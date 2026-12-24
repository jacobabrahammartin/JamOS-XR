// JamOSFolder.ts
// Three.js + TypeScript • JamOS "Retro Futurism Folder"
// FINAL: Twin-Plane Support + Cinematic Close + Optimized Circuit Shader (Masking)
import * as THREE from "three";
import { JamOSProjectFolderScreen } from "./JamOSProjectFolderScreen.js?v=folder-search-1";
const Ease = {
    linear: (t) => t,
    inQuad: (t) => t * t,
    outQuad: (t) => t * (2 - t),
    appleSmooth: (t) => 1 - Math.pow(1 - t, 5),
    heavyClose: (t) => 1 - Math.pow(1 - t, 3),
};
class StepSequencer {
    _raf = null;
    _cancelToken = 0;
    cancel() {
        this._cancelToken++;
        if (this._raf !== null) {
            cancelAnimationFrame(this._raf);
            this._raf = null;
        }
    }
    async play(steps) {
        this.cancel();
        const token = this._cancelToken;
        for (let i = 0; i < steps.length; i++) {
            if (token !== this._cancelToken)
                return;
            const step = steps[i];
            const ease = step.ease ?? Ease.linear;
            step.onStart?.();
            await new Promise((resolve) => {
                const start = performance.now();
                const tick = (now) => {
                    if (token !== this._cancelToken)
                        return resolve();
                    const t = Math.min(1, (now - start) / Math.max(0.0001, step.duration * 1000));
                    const k = ease(t);
                    step.onUpdate(k);
                    if (t >= 1) {
                        step.onComplete?.();
                        this._raf = null;
                        resolve();
                    }
                    else {
                        this._raf = requestAnimationFrame(tick);
                    }
                };
                this._raf = requestAnimationFrame(tick);
            });
        }
    }
}
// #endregion
// #region Procedural Resources (Cached)
const TEXTURE_SIZE = 1024;
let _sharedCircuitTexture = null;
function getSharedCircuitTexture() {
    if (_sharedCircuitTexture)
        return _sharedCircuitTexture;
    const canvas = document.createElement("canvas");
    canvas.width = TEXTURE_SIZE;
    canvas.height = TEXTURE_SIZE;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const drawTrace = (x1, y1, x2, y2) => {
        ctx.beginPath();
        const bright = 0.4 + Math.random() * 0.6;
        ctx.strokeStyle = `rgba(255, 255, 255, ${bright})`;
        ctx.lineWidth = 2 + Math.random() * 3;
        ctx.moveTo(x1, y1);
        if (Math.random() > 0.5) {
            ctx.lineTo(x2, y1);
            ctx.lineTo(x2, y2);
        }
        else {
            ctx.lineTo(x1, y2);
            ctx.lineTo(x2, y2);
        }
        ctx.stroke();
        if (Math.random() > 0.3) {
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.arc(x2, y2, 4, 0, Math.PI * 2);
            ctx.fill();
        }
    };
    const cells = 10;
    const cellSize = TEXTURE_SIZE / cells;
    for (let i = 0; i < 100; i++) {
        const c1x = Math.floor(Math.random() * cells) * cellSize + (cellSize / 2);
        const c1y = Math.floor(Math.random() * cells) * cellSize + (cellSize / 2);
        const offX = (Math.random() - 0.5) * 600;
        const offY = (Math.random() - 0.5) * 300;
        drawTrace(c1x, c1y, c1x + offX, c1y + offY);
    }
    _sharedCircuitTexture = new THREE.CanvasTexture(canvas);
    _sharedCircuitTexture.wrapS = THREE.RepeatWrapping;
    _sharedCircuitTexture.wrapT = THREE.RepeatWrapping;
    _sharedCircuitTexture.anisotropy = 4;
    _sharedCircuitTexture.colorSpace = THREE.NoColorSpace;
    return _sharedCircuitTexture;
}
// #endregion
// #region Shaders
const GLASS_SHADER = {
    vertex: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
    fragment: `
    uniform vec3 uBaseColor;
    uniform vec3 uRimColor;
    uniform float uOpacity;

    varying vec3 vNormal;
    varying vec3 vViewPosition;

    void main() {
      vec3 viewDir = normalize(vViewPosition);
      float rim = 1.0 - max(dot(viewDir, vNormal), 0.0);
      float fresnel = pow(clamp(rim, 0.0, 1.0), 3.0);
      vec3 finalColor = mix(uBaseColor, uRimColor, fresnel * 0.5);
      float alpha = uOpacity + (fresnel * 0.3);
      gl_FragColor = vec4(finalColor, clamp(alpha, 0.0, 0.95));
    }
  `
};
// ★ UPDATED: Optimized Circuit Shader with Center Masking
const OPTIMIZED_CIRCUIT_SHADER = {
    vertex: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 pos = position + (normal * 0.002);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
    fragment: `
    uniform sampler2D uMap;
    uniform vec3 uColor;
    uniform float uTime;
    uniform float uFlowSpeed;
    uniform float uIntensity;

    // ★ MASKING UNIFORMS
    uniform vec2 uScreenRatio; // x = width ratio, y = height ratio
    uniform float uMaskActive; // 1.0 = mask enabled, 0.0 = disabled

    varying vec2 vUv;

    void main() {
      // 1. Basic Circuit Sample
      vec4 data = texture2D(uMap, vec2(vUv.x * 2.0, vUv.y));
      float signal = data.r;
      if (signal < 0.05) discard;

      // 2. ★ OPTIMIZATION: Discard if inside Screen Area
      if (uMaskActive > 0.5) {
          // Check X (Centered)
          float halfW = uScreenRatio.x * 0.5;
          bool inX = (vUv.x > (0.5 - halfW)) && (vUv.x < (0.5 + halfW));

          // Check Y (Anchored at hinge/bottom UV=0)
          bool inY = vUv.y < uScreenRatio.y;

          if (inX && inY) discard;
      }

      float flow = uTime * uFlowSpeed;
      float wave = sin((vUv.x * 2.0 + vUv.y) * 8.0 + flow) * 0.5 + 0.5;
      wave = pow(wave, 8.0);

      vec3 glow = uColor * signal * 0.8;
      glow += vec3(1.0) * signal * wave * uIntensity;

      gl_FragColor = vec4(glow, 1.0);
    }
  `
};
const STROKE_SHADER = {
    vertex: `
    void main() {
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
    fragment: `
    uniform vec3 uColor;
    uniform float uTime;
    uniform float uOpacity;
    void main() {
      float pulse = sin(uTime * 3.0) * 0.2 + 0.8;
      gl_FragColor = vec4(uColor * pulse, uOpacity);
    }
  `
};
export class JamOSFolder extends THREE.Group {
    isOpen = false;
    // ★ PUBLIC STATE: Prevents race conditions during close animations
    isClosing = false;
    ready;
    onOpenStart = null;
    onOpenComplete = null;
    onCloseStart = null;
    onCloseComplete = null;
    topFlapGroup;
    hingeGroup;
    bottomFlapGroup;
    latchGroup;
    _screen;
    // Null outside handheld card presentation: the existing standalone hinge owns width.
    _cardPresentationScale = null;
    setCardPresentationScale(scale, aspectY = 1) {
        this._cardPresentationScale = scale;
        scale !== null && this.scale.set(scale, scale * aspectY, scale);
    }
    _applyHingeWidth(width) {
        this.scale.setX(this._cardPresentationScale ?? width);
    }
    _pendingProfileKey = null;
    _activeProjectKey = null;
    _anchorTarget = null;
    _anchorOffset = new THREE.Vector3(0, 1, 0);
    _latchBaseY = 0;
    glassMat;
    circuitMat;
    strokeMat;
    _isLocked = false;
    _sequencer = new StepSequencer();
    _opts;
    // ★ GEOMETRY CACHE (Performance Optimization)
    static _geometryCache = new Map();
    _boundSpotlightHandler;
    // ---------------------------------------------------------------------------
    // A11Y: Orange border + render priority (folder must visually pop ABOVE the card)
    // ---------------------------------------------------------------------------
    _a11yBorderTop = null;
    _a11yBorderBottom = null;
    _a11yBorderMatTop = null;
    _a11yBorderMatBottom = null;
    _isA11yMode = false;
    // When open, we force the folder to render "on top" of the rail/card plane.
    _topmostActive = false;
    // Cache original depth flags so we can restore them after closing.
    _matDepthCache = new WeakMap();
    constructor(options = {}) {
        super();
        this._opts = {
            circuitMapUrl: "",
            baseColor: options.baseColor ?? 0x000205,
            glowColor: options.glowColor ?? 0x00aaff,
            opacity: options.opacity ?? 0.8,
            blendMode: options.blendMode ?? "glass",
            width: options.width ?? 5.0,
            height: options.height ?? 0.9
        };
        this.scale.set(0.5, 1, 1);
        this.ready = this.#init();
        this._boundSpotlightHandler = this.handleSpotlightEvent.bind(this);
        window.addEventListener("jamos-project-spotlight", this._boundSpotlightHandler);
    }
    handleSpotlightEvent(e) {
        const detail = e.detail;
        if (detail && detail.label) {
            this._activeProjectKey = detail.label;
        }
    }
    setProjectProfile(key) {
        this._activeProjectKey = key;
        if (this._screen) {
            if (this.isOpen)
                this._screen.showProject(key);
        }
        else {
            this._pendingProfileKey = key;
        }
    }
    setAnchor(target, offset) {
        this._anchorTarget = target;
        if (offset)
            this._anchorOffset.copy(offset);
    }
    update(deltaTime) {
        if (this.circuitMat)
            this.circuitMat.uniforms.uTime.value += deltaTime;
        if (this.strokeMat)
            this.strokeMat.uniforms.uTime.value += deltaTime;
        if (this._screen)
            this._screen.tick(deltaTime);
        if (this._anchorTarget) {
            this.position.copy(this._anchorTarget.position).add(this._anchorOffset);
            this.rotation.copy(this._anchorTarget.rotation);
        }
        // A11Y sync (global toggle from AccessibilityManager) + open-state render priority.
        const a11yNow = !!window.__A11Y_ENABLED__;
        if (a11yNow !== this._isA11yMode)
            this.setAccessibilityMode(a11yNow);
        const wantTopmost = (this.isOpen || this.isClosing);
        if (wantTopmost !== this._topmostActive)
            this.setTopmostRenderPriority(wantTopmost);
    }
    interact() {
        if (this._isLocked || !this.hingeGroup)
            return false;
        if (this.isOpen)
            this.#close(false);
        else
            this.#open();
        return true;
    }
    open() {
        if (this._isLocked || this.isOpen)
            return false;
        return this.interact();
    }
    // ★ NEW: Allow Fast Close (instant=true) for scrolling
    close(instant = false) {
        if (this._isLocked || !this.isOpen)
            return false;
        return this.#close(instant);
    }
    /**
     * Deterministic async open for the Autonomous Agent / controller layer.
     * Resolves on onOpenComplete.
     */
    openAsync() {
        if (this._isLocked)
            return Promise.resolve();
        if (this.isOpen)
            return Promise.resolve();
        return new Promise((resolve) => {
            const prev = this.onOpenComplete;
            this.onOpenComplete = () => {
                try {
                    prev?.();
                }
                catch { }
                resolve();
            };
            this.open();
        });
    }
    /**
     * Deterministic async close for the Autonomous Agent / controller layer.
     * Resolves on onCloseComplete.
     */
    closeAsync(instant = false) {
        if (this._isLocked)
            return Promise.resolve();
        if (!this.isOpen)
            return Promise.resolve();
        return new Promise((resolve) => {
            const prev = this.onCloseComplete;
            this.onCloseComplete = () => {
                try {
                    prev?.();
                }
                catch { }
                resolve();
            };
            this.close(instant);
        });
    }
    waitForTypingComplete() {
        const s = this._screen;
        if (s?.waitForTypingComplete)
            return s.waitForTypingComplete();
        return Promise.resolve();
    }
    dispatchStateEvent(state) {
        const detail = { state: state, project: this._activeProjectKey, folderId: this.uuid };
        this.dispatchEvent({type: "jamos_folder_state", detail});
        const event = new CustomEvent("jamos_folder_state", { detail });
        window.dispatchEvent(event);
        // New semantic events for Accessibility priority / folder readability
        if (state === "opened") {
            window.dispatchEvent(new CustomEvent("jamos:folder-open", { detail }));
        }
        else if (state === "closed") {
            window.dispatchEvent(new CustomEvent("jamos:folder-close", { detail }));
        }
    }
    // ★ HELPER: Get or Create Geometry
    getGeometry(width, height) {
        const key = `${width.toFixed(3)}_${height.toFixed(3)}`;
        if (JamOSFolder._geometryCache.has(key)) {
            return JamOSFolder._geometryCache.get(key);
        }
        const w = width / 2;
        const h = height / 2;
        const tabW = Math.min(0.6, w * 0.4);
        const tabH = 0.10;
        const r = 0.06;
        const shape = new THREE.Shape();
        shape.moveTo(-w + r, -h);
        shape.lineTo(w - r, -h);
        shape.quadraticCurveTo(w, -h, w, -h + r);
        shape.lineTo(w, h - tabH - r);
        shape.quadraticCurveTo(w, h - tabH, w - r, h - tabH);
        shape.lineTo(w - tabW + r, h - tabH);
        shape.quadraticCurveTo(w - tabW, h - tabH, w - tabW, h - tabH + r);
        shape.lineTo(w - tabW, h - r);
        shape.quadraticCurveTo(w - tabW, h, w - tabW - r, h);
        shape.lineTo(-w + r, h);
        shape.quadraticCurveTo(-w, h, -w, h - r);
        shape.lineTo(-w, -h + r);
        shape.quadraticCurveTo(-w, -h, -w + r, -h);
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth: 0.03,
            bevelEnabled: true,
            bevelThickness: 0.005,
            bevelSize: 0.005,
            bevelSegments: 1
        });
        geometry.center();
        // Planar UVs
        geometry.computeBoundingBox();
        const sz = new THREE.Vector3();
        geometry.boundingBox.getSize(sz);
        const min = geometry.boundingBox.min;
        const uvAttr = geometry.attributes.uv;
        const posAttr = geometry.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
            uvAttr.setXY(i, (posAttr.getX(i) - min.x) / sz.x, (posAttr.getY(i) - min.y) / sz.y);
        }
        uvAttr.needsUpdate = true;
        JamOSFolder._geometryCache.set(key, geometry);
        return geometry;
    }
    async #init() {
        const texture = getSharedCircuitTexture();
        this.glassMat = new THREE.ShaderMaterial({
            vertexShader: GLASS_SHADER.vertex,
            fragmentShader: GLASS_SHADER.fragment,
            uniforms: {
                uBaseColor: { value: new THREE.Color(this._opts.baseColor) },
                uRimColor: { value: new THREE.Color(this._opts.glowColor) },
                uOpacity: { value: this._opts.opacity }
            },
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: true
        });
        this.circuitMat = new THREE.ShaderMaterial({
            vertexShader: OPTIMIZED_CIRCUIT_SHADER.vertex,
            fragmentShader: OPTIMIZED_CIRCUIT_SHADER.fragment,
            uniforms: {
                uMap: { value: texture },
                uColor: { value: new THREE.Color(this._opts.glowColor) },
                uTime: { value: 0 },
                uFlowSpeed: { value: 1.5 },
                uIntensity: { value: 2.0 },
                uScreenRatio: { value: new THREE.Vector2(0.9, 0.9) },
                uMaskActive: { value: 0.0 }
            },
            transparent: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true
        });
        this.strokeMat = new THREE.ShaderMaterial({
            vertexShader: STROKE_SHADER.vertex,
            fragmentShader: STROKE_SHADER.fragment,
            uniforms: {
                uColor: { value: new THREE.Color(this._opts.glowColor) },
                uOpacity: { value: 0.9 },
                uTime: { value: 0 }
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending
        });
        const geometry = this.getGeometry(this._opts.width, this._opts.height);
        const edgeGeo = new THREE.EdgesGeometry(geometry, 15);
        const h = this._opts.height / 2;
        // ★ CALCULATE MASK RATIOS (Visual Fix)
        const bezel = 0.15;
        const screenW = Math.max(0.1, this._opts.width - bezel);
        const screenH_OneFlap = (Math.max(0.1, (this._opts.height * 2) - bezel - 0.1)) / 2;
        const flapH = this._opts.height;
        const ratioX = screenW / this._opts.width;
        const ratioY = screenH_OneFlap / flapH;
        this.circuitMat.uniforms.uScreenRatio.value.set(ratioX, ratioY);
        // ★ TOP FLAP (Base)
        this.topFlapGroup = new THREE.Group();
        this.topFlapGroup.position.y = -h;
        this.topFlapGroup.add(new THREE.Mesh(geometry, this.glassMat), new THREE.Mesh(geometry, this.circuitMat), new THREE.LineSegments(edgeGeo, this.strokeMat));
        this.add(this.topFlapGroup);
        // ★ HINGE GROUP (Holds Bottom Flap)
        this.hingeGroup = new THREE.Group();
        this.hingeGroup.position.y = -(h * 2);
        this.hingeGroup.rotation.x = -Math.PI;
        this.add(this.hingeGroup);
        // ★ SCREEN INTEGRATION
        // XR fix: keep both screen halves on the visible surface of each flap and make
        // their placement explicit instead of relying on mixed inherited defaults.
        const screenH = Math.max(0.1, (this._opts.height * 2) - bezel - 0.1);
        const screenSurfaceOffset = 0.045;
        const flapScreenCenterY = -h + (screenH / 4);
        this._screen = new JamOSProjectFolderScreen({ width: screenW, height: screenH });
        this._screen.topGroup.position.set(0, flapScreenCenterY, screenSurfaceOffset);
        this.topFlapGroup.add(this._screen.topGroup);
        if (this._pendingProfileKey) {
            if (this.isOpen) {
                this._screen.showProject(this._pendingProfileKey);
            }
            this._pendingProfileKey = null;
        }
        // ★ BOTTOM FLAP
        this.bottomFlapGroup = new THREE.Group();
        this.bottomFlapGroup.position.y = -h;
        this.bottomFlapGroup.rotation.x = Math.PI;
        this.bottomFlapGroup.add(new THREE.Mesh(geometry, this.glassMat), new THREE.Mesh(geometry, this.circuitMat), new THREE.LineSegments(edgeGeo, this.strokeMat));
        this.hingeGroup.add(this.bottomFlapGroup);
        // XR fix: the bottom flap is already rotated by PI, so the screen group keeps its
        // upright content rotation but must sit on the mirrored front surface with a negative local Z.
        this._screen.bottomGroup.rotation.x = Math.PI;
        this._screen.bottomGroup.position.set(0, flapScreenCenterY, -screenSurfaceOffset);
        this.bottomFlapGroup.add(this._screen.bottomGroup);
        const latchGeo = new THREE.BoxGeometry(0.3, 0.05, 0.05);
        const latchEdgeGeo = new THREE.EdgesGeometry(latchGeo);
        this.latchGroup = new THREE.Group();
        this._latchBaseY = -h - 0.45 - 0.02;
        this.latchGroup.position.set(0, this._latchBaseY, 0.02);
        this.latchGroup.add(new THREE.Mesh(latchGeo, this.glassMat), new THREE.Mesh(latchGeo, this.circuitMat), new THREE.LineSegments(latchEdgeGeo, this.strokeMat));
        this.bottomFlapGroup.add(this.latchGroup);
        // ─────────────────────────────────────────────────────────────
        // A11Y: Orange border (outline) that can be toggled by Accessibility Mode
        // ─────────────────────────────────────────────────────────────
        const a11yBorderMatTop = new THREE.LineBasicMaterial({
            color: 0xffaa00,
            transparent: true,
            opacity: 0.0,
            depthTest: false,
            depthWrite: false,
        });
        const a11yBorderMatBottom = a11yBorderMatTop.clone();
        this._a11yBorderMatTop = a11yBorderMatTop;
        this._a11yBorderMatBottom = a11yBorderMatBottom;
        this._a11yBorderTop = new THREE.LineSegments(edgeGeo, a11yBorderMatTop);
        this._a11yBorderTop.position.z = 0.08;
        this._a11yBorderTop.renderOrder = 520;
        this._a11yBorderTop.visible = false;
        this.topFlapGroup.add(this._a11yBorderTop);
        this._a11yBorderBottom = new THREE.LineSegments(edgeGeo, a11yBorderMatBottom);
        this._a11yBorderBottom.position.z = 0.08;
        this._a11yBorderBottom.renderOrder = 520;
        this._a11yBorderBottom.visible = false;
        this.bottomFlapGroup.add(this._a11yBorderBottom);
        // Initialize from global state (if AccessibilityManager has already toggled).
        this.setAccessibilityMode(!!window.__A11Y_ENABLED__);
    }
    // #region Animation Logic
    #open() {
        this._isLocked = true;
        this.isOpen = true;
        this.isClosing = false;
        this.onOpenStart?.();
        this.setTopmostRenderPriority(true);
        this.dispatchStateEvent("opening");
        if (this._screen && this._activeProjectKey) {
            this._screen.showProject(this._activeProjectKey);
        }
        const hinge = this.hingeGroup;
        const uniforms = this.circuitMat.uniforms;
        const startRot = hinge.rotation.x;
        const startScale = this.scale.x;
        this._sequencer.play([
            {
                duration: 1.2, ease: Ease.appleSmooth,
                onUpdate: (k) => {
                    hinge.rotation.x = THREE.MathUtils.lerp(startRot, 0, k);
                    this._applyHingeWidth(THREE.MathUtils.lerp(startScale, 1.0, k));
                    uniforms.uFlowSpeed.value = THREE.MathUtils.lerp(1.5, 8.0, k);
                    uniforms.uIntensity.value = THREE.MathUtils.lerp(2.0, 5.0, k);
                    this.latchGroup.position.y = this._latchBaseY;
                }
            },
            {
                duration: 0.6, ease: Ease.outQuad,
                onUpdate: (k) => {
                    uniforms.uFlowSpeed.value = THREE.MathUtils.lerp(8.0, 1.5, k);
                    uniforms.uIntensity.value = THREE.MathUtils.lerp(5.0, 2.0, k);
                }
            },
            {
                duration: 0.001, onUpdate: () => { },
                onStart: () => {
                    hinge.rotation.x = 0;
                    this._applyHingeWidth(1.0);
                    this._isLocked = false;
                    uniforms.uMaskActive.value = 1.0;
                    this.onOpenComplete?.();
                    this.dispatchStateEvent("opened");
                }
            }
        ]);
    }
    // ★ NEW: Fast Close support
    #close(instant) {
        this._isLocked = true;
        if (this.circuitMat)
            this.circuitMat.uniforms.uMaskActive.value = 0.0;
        this.isOpen = true;
        this.isClosing = true;
        this.onCloseStart?.();
        this.dispatchStateEvent("closing");
        if (this._screen)
            this._screen.hideProject();
        const hinge = this.hingeGroup;
        const uniforms = this.circuitMat.uniforms;
        const startRot = hinge.rotation.x;
        const startScale = this.scale.x;
        const duration = instant ? 0.35 : 1.6;
        this._sequencer.play([
            {
                duration: duration,
                ease: Ease.linear,
                onUpdate: (progress) => {
                    const rotP = instant ? progress : THREE.MathUtils.smoothstep(progress, 0.25, 1.0);
                    const rotK = Ease.heavyClose(rotP);
                    hinge.rotation.x = THREE.MathUtils.lerp(startRot, -Math.PI, rotK);
                    const scaleP = instant ? progress : THREE.MathUtils.smoothstep(progress, 0.5, 1.0);
                    const scaleK = Ease.appleSmooth(scaleP);
                    this._applyHingeWidth(THREE.MathUtils.lerp(startScale, 0.5, scaleK));
                    const latchP = instant ? progress : THREE.MathUtils.smoothstep(progress, 0.9, 1.0);
                    this.latchGroup.position.y = THREE.MathUtils.lerp(this._latchBaseY, this._latchBaseY + 0.05, latchP);
                    uniforms.uFlowSpeed.value = THREE.MathUtils.lerp(1.5, -4.0, rotK);
                }
            },
            {
                duration: 0.001, onUpdate: () => { },
                onStart: () => {
                    hinge.rotation.x = -Math.PI;
                    this._applyHingeWidth(0.5);
                    this.latchGroup.position.y = this._latchBaseY;
                    this._isLocked = false;
                    this.isOpen = false;
                    this.isClosing = false;
                    this.setTopmostRenderPriority(false);
                    this.onCloseComplete?.();
                    this.dispatchStateEvent("closed");
                }
            }
        ]);
        return true;
    }
    // ---------------------------------------------------------------------------
    // A11Y helpers
    // ---------------------------------------------------------------------------
    setAccessibilityMode(enabled) {
        const on = !!enabled;
        this._isA11yMode = on;
        const opacity = on ? 1.0 : 0.0;
        if (this._a11yBorderMatTop)
            this._a11yBorderMatTop.opacity = opacity;
        if (this._a11yBorderMatBottom)
            this._a11yBorderMatBottom.opacity = opacity;
        if (this._a11yBorderTop)
            this._a11yBorderTop.visible = opacity > 0.001;
        if (this._a11yBorderBottom)
            this._a11yBorderBottom.visible = opacity > 0.001;
    }
    setTopmostRenderPriority(enabled) {
        const on = !!enabled;
        this._topmostActive = on;
        const immersiveXR = typeof document !== "undefined" && !!document.body?.classList.contains("jamos-xr-active");
        // Render-order scheme:
        // Pull a "base" from the parent CardRail, if provided, so the folder can sit above
        // ALL card layers but still below global effects that intentionally render above UI.
        const extBase = Number(this.userData?.__jamosFolderRenderBase);
        const selfRO = Number(this.renderOrder);
        const BASE = (on && Number.isFinite(extBase)) ? extBase :
            (on && Number.isFinite(selfRO) && selfRO > 0) ? selfRO :
                500;
        const BORDER = BASE + 20;
        const SCREEN = BASE + 30;
        this.traverse((obj) => {
            const anyObj = obj;
            const isRenderable = !!anyObj.isMesh || !!anyObj.isLine || !!anyObj.isLineSegments;
            if (!isRenderable)
                return;
            // Detect folder screen meshes (tagged in JamOSProjectFolderScreen.ts).
            const isScreen = !!anyObj.userData && !!anyObj.userData.__jamosFolderScreen === true;
            if (isScreen)
                anyObj.frustumCulled = false;
            anyObj.renderOrder = on ? (isScreen ? SCREEN : BASE) : 0;
            // Materials: disable depth test while open so the folder cannot be occluded by the card plane.
            const mats = [];
            const mat = anyObj.material;
            if (mat) {
                if (Array.isArray(mat))
                    mats.push(...mat);
                else
                    mats.push(mat);
            }
            for (const m of mats) {
                if (!this._matDepthCache.has(m)) {
                    this._matDepthCache.set(m, {
                        depthTest: m.depthTest ?? true,
                        depthWrite: m.depthWrite ?? true,
                    });
                }
                const cached = this._matDepthCache.get(m);
                if (on) {
                    if (immersiveXR) {
                        m.depthTest = cached.depthTest;
                        m.depthWrite = false;
                    }
                    else {
                        m.depthTest = false;
                        m.depthWrite = false;
                    }
                }
                else {
                    m.depthTest = cached.depthTest;
                    m.depthWrite = cached.depthWrite;
                }
                m.needsUpdate = true;
            }
        });
        // Accessibility outline order:
        if (this._a11yBorderTop)
            this._a11yBorderTop.renderOrder = BORDER;
        if (this._a11yBorderBottom)
            this._a11yBorderBottom.renderOrder = BORDER;
        // Ensure screen groups stay above the border even if they were created before a11y was enabled.
        if (on && this._screen) {
            const bump = (g) => {
                g.traverse((o) => {
                    const ao = o;
                    if (!ao.isMesh)
                        return;
                    ao.renderOrder = SCREEN;
                });
            };
            bump(this._screen.topGroup);
            bump(this._screen.bottomGroup);
        }
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { try {
        this._sequencer.cancel();
    }
    catch { } ; try {
        this.visible = false;
    }
    catch { } ; try {
        console.debug('[DOMPresenterPause] JamOSFolder released DOM folder animation state', { reason });
    }
    catch { } }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { try {
        console.debug('[DOMPresenterPause] JamOSFolder browser presenter eligible to resume', { reason });
    }
    catch { } }
    dispose() {
        this._sequencer.cancel();
        window.removeEventListener("jamos-project-spotlight", this._boundSpotlightHandler);
        [this.topFlapGroup, this.bottomFlapGroup, this.latchGroup].forEach(g => g?.traverse((o) => {
            if ((o.isMesh || o.isLine) && o.geometry.type !== 'ExtrudeGeometry')
                o.geometry?.dispose();
        }));
        this.glassMat?.dispose();
        this.circuitMat?.dispose();
        this.strokeMat?.dispose();
        this._a11yBorderMatTop?.dispose();
        this._a11yBorderMatBottom?.dispose();
        if (this._screen)
            this._screen.dispose();
    }
    get screen() {
        return this._screen ?? null;
    }
    isTyping() {
        return this._screen ? this._screen.isTyping : false;
    }
}
