// @ts-nocheck
import * as THREE from "three";
const _V0 = new THREE.Vector3();
const _V1 = new THREE.Vector3();
const _V2 = new THREE.Vector3();
const _V3 = new THREE.Vector3();
const _Q0 = new THREE.Quaternion();
const _Q1 = new THREE.Quaternion();
const _E0 = new THREE.Euler();
const _M0 = new THREE.Matrix4();
const _C0 = new THREE.Color();
const RETURN_BEACON_DOCK_RING_INNER_RADIUS = 0.38;
function clamp01(v) {
    return v <= 0 ? 0 : v >= 1 ? 1 : v;
}
function safeFinite(value, fallback) {
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? n : fallback;
}
function normalizeId(value, fallback) {
    const s = String(value ?? "").trim();
    return s.length ? s : fallback;
}
function damp(current, target, sharpness, dt) {
    return current + (target - current) * (1 - Math.exp(-Math.max(0.001, sharpness) * Math.max(0, dt)));
}
function smoothstep(edge0, edge1, x) {
    if (edge0 === edge1)
        return x < edge0 ? 0 : 1;
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}
function disposeMaterial(material) {
    if (!material)
        return;
    if (Array.isArray(material)) {
        for (const m of material)
            disposeMaterial(m);
        return;
    }
    material.dispose();
}
function disposeObjectTree(root) {
    root.traverse((obj) => {
        const anyObj = obj;
        if (anyObj.geometry)
            anyObj.geometry.dispose();
        if (anyObj.material)
            disposeMaterial(anyObj.material);
    });
}
function resolveOptions(options) {
    return {
        id: normalizeId(options.id, "spatial-card-rail-mini-spotlight"),
        colorPrimary: new THREE.Color(options.colorPrimary ?? "#22d8ff"),
        colorSecondary: new THREE.Color(options.colorSecondary ?? "#126cff"),
        colorAccent: new THREE.Color(options.colorAccent ?? "#9eeeff"),
        glassColor: new THREE.Color(options.glassColor ?? "#0b2136"),
        stationaryRadius: safeFinite(options.stationaryRadius, 0.34),
        expandedRadius: safeFinite(options.expandedRadius, 0.46),
        carryRadius: safeFinite(options.carryRadius, 0.18),
        verticalColumnHeight: safeFinite(options.verticalColumnHeight, 0.34),
        worldYOffset: safeFinite(options.worldYOffset, -0.22),
        cardLocalYOffset: safeFinite(options.cardLocalYOffset, -0.18),
        cardForwardOffset: safeFinite(options.cardForwardOffset, 0.016),
        explicitWorldYOffset: safeFinite(options.explicitWorldYOffset, 0),
        movementSharpness: safeFinite(options.movementSharpness, 12.5),
        opacitySharpness: safeFinite(options.opacitySharpness, 9.0),
        scaleSharpness: safeFinite(options.scaleSharpness, 9.6),
        stationaryIntensity: safeFinite(options.stationaryIntensity, 1.0),
        expandedIntensity: safeFinite(options.expandedIntensity, 1.14),
        carryIntensity: safeFinite(options.carryIntensity, 0.46),
        hiddenIntensity: safeFinite(options.hiddenIntensity, 0),
        stationaryOpacity: safeFinite(options.stationaryOpacity, 0.92),
        carryOpacity: safeFinite(options.carryOpacity, 0.42),
        trackingMode: options.trackingMode ?? "world-under-card",
        poseState: options.poseState ?? "stationary",
        sizeState: options.sizeState ?? "mini",
        layoutMode: options.layoutMode ?? "rail",
        shapeMode: options.shapeMode ?? "curved",
        showCarryGlowWhenGrabbed: options.showCarryGlowWhenGrabbed !== false,
        alignToCardYaw: options.alignToCardYaw !== false,
        alignToCardPlaneInCarryMode: options.alignToCardPlaneInCarryMode !== false,
        renderOrderBase: Math.floor(options.renderOrderBase ?? 11600),
    };
}
const RadialSpotlightVertexShader = `
  varying vec2 vUv;
  varying vec3 vWorld;

  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const RadialSpotlightFragmentShader = `
  precision highp float;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform float uModeT;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uGlassColor;

  varying vec2 vUv;
  varying vec3 vWorld;

  void main() {
    vec2 c = vUv - vec2(0.5);
    float r = length(c) * 2.0;
    float radial = smoothstep(1.0, 0.0, r);
    float core = smoothstep(0.34, 0.0, r);
    float ring1 = 1.0 - smoothstep(0.018, 0.052, abs(r - 0.58));
    float ring2 = 1.0 - smoothstep(0.018, 0.045, abs(r - 0.86));
    float scan = 0.5 + 0.5 * sin(r * 20.0 - uTime * 3.2);
    float shimmer = 0.5 + 0.5 * sin((vWorld.x + vWorld.z) * 28.0 + uTime * 1.4);

    float carryTrim = mix(1.0, 0.64, uModeT);
    float alpha = radial * 0.22 + core * 0.24 + ring1 * 0.40 + ring2 * 0.48 + scan * ring2 * 0.14 + shimmer * radial * 0.035;
    alpha *= uOpacity * uIntensity * carryTrim;

    vec3 color = mix(uGlassColor, uColorB, radial * 0.45);
    color = mix(color, uColorA, clamp(ring1 + ring2 + core * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
  }
`;
const RingLineVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const RingLineFragmentShader = `
  precision highp float;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform float uRingIndex;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec2 vUv;

  void main() {
    vec2 c = vUv - vec2(0.5);
    float r = length(c) * 2.0;
    float theta = atan(c.y, c.x);
    float scan = smoothstep(0.86, 1.0, sin(theta * 3.0 + uTime * (1.6 + uRingIndex * 0.18)) * 0.5 + 0.5);
    float pulse = 0.74 + 0.26 * sin(uTime * 2.2 + uRingIndex * 1.11);
    float edge = 1.0 - smoothstep(0.72, 1.0, abs(r - 0.84));

    float alpha = (edge * 0.58 + scan * edge * 0.22) * pulse * uOpacity * uIntensity;
    vec3 color = mix(uColorB, uColorA, clamp(edge + scan * 0.2, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
  }
`;
const SearchHandleVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SearchHandleFragmentShader = `
  precision highp float;

  uniform float uOpacity;
  uniform float uMorph;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    const float HANDLE_WIDTH = 0.058;
    const float HANDLE_LENGTH = 0.30;
    const float HANDLE_RADIUS = HANDLE_WIDTH * 0.5;

    float morph = clamp(uMorph, 0.0, 1.0);
    float visibleLength = max(HANDLE_RADIUS * 2.0, HANDLE_LENGTH * morph);
    vec2 p = vec2((vUv.x - 0.5) * HANDLE_WIDTH, vUv.y * HANDLE_LENGTH);
    vec2 a = vec2(0.0, HANDLE_RADIUS);
    vec2 b = vec2(0.0, max(HANDLE_RADIUS, visibleLength - HANDLE_RADIUS));
    vec2 ba = b - a;
    float denom = max(dot(ba, ba), 0.000001);
    float h = clamp(dot(p - a, ba) / denom, 0.0, 1.0);
    float d = length(p - (a + ba * h)) - HANDLE_RADIUS;

    float core = 1.0 - smoothstep(0.0, 0.012, d);
    float halo = 1.0 - smoothstep(0.0, 0.050, d);
    float materialize = smoothstep(0.0, 0.10, morph);
    float alpha = (core * 0.92 + halo * 0.34) * uOpacity * materialize;

    if (alpha <= 0.001) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;
const VerticalGlowVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const VerticalGlowFragmentShader = `
  precision highp float;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform float uModeT;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec2 vUv;

  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float y = vUv.y;
    float center = smoothstep(1.0, 0.0, x);
    float vertical = smoothstep(0.0, 0.08, y) * (1.0 - smoothstep(0.74, 1.0, y));
    float ray = smoothstep(0.72, 1.0, sin(y * 17.0 - uTime * 2.3) * 0.5 + 0.5);
    float carryTrim = mix(1.0, 0.38, uModeT);
    float alpha = (center * 0.16 + center * ray * 0.08) * vertical * uOpacity * uIntensity * carryTrim;
    vec3 color = mix(uColorB, uColorA, ray * 0.4 + center * 0.28);
    gl_FragColor = vec4(color, alpha);
  }
`;
const PulseDotVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const PulseDotFragmentShader = `
  precision highp float;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uIntensity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec2 vUv;

  void main() {
    vec2 c = vUv - vec2(0.5);
    float r = length(c) * 2.0;
    float pulse = 0.75 + 0.25 * sin(uTime * 5.2);
    float core = smoothstep(0.82, 0.0, r);
    float edge = 1.0 - smoothstep(0.66, 1.0, abs(r - 0.44));
    float alpha = (core * 0.40 + edge * 0.42) * pulse * uOpacity * uIntensity;
    vec3 color = mix(uColorB, uColorA, core + edge * 0.6);
    gl_FragColor = vec4(color, alpha);
  }
`;
function makeShaderMaterial(vertexShader, fragmentShader, uniforms) {
    return new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
}
export class SpatialCardRailMiniSpotlight extends THREE.Group {
    plateRoot = new THREE.Group();
    ringRoot = new THREE.Group();
    columnRoot = new THREE.Group();
    carryRoot = new THREE.Group();
    searchGlyphRoot = new THREE.Group();
    searchGlyphRing = null;
    searchGlyphRingMaterial = null;
    searchHandle = null;
    searchHandleMaterial = null;
    options;
    allShaderMaterials = [];
    mode = "hidden";
    poseState;
    sizeState;
    layoutMode;
    shapeMode;
    trackingMode;
    target = null;
    activeCardIndex = -1;
    targetSource = "fallback";
    elapsed = 0;
    opacity = 0;
    targetOpacity = 0;
    intensity = 0;
    targetIntensity = 0;
    radius = 0.0001;
    targetRadius = 0.0001;
    modeT = 0;
    targetModeT = 0;
    searchMorph = 0;
    targetSearchMorph = 0;
    disposed = false;
    targetWorldPosition = new THREE.Vector3();
    targetWorldQuaternion = new THREE.Quaternion();
    currentWorldPosition = new THREE.Vector3();
    currentWorldQuaternion = new THREE.Quaternion();
    hasResolvedTarget = false;
    constructor(options = {}) {
        super();
        this.options = resolveOptions(options);
        this.poseState = this.options.poseState;
        this.sizeState = this.options.sizeState;
        this.layoutMode = this.options.layoutMode;
        this.shapeMode = this.options.shapeMode;
        this.trackingMode = this.options.trackingMode;
        this.name = this.options.id;
        this.visible = false;
        this.matrixAutoUpdate = true;
        this.plateRoot.name = `${this.options.id}:plateRoot`;
        this.ringRoot.name = `${this.options.id}:ringRoot`;
        this.columnRoot.name = `${this.options.id}:columnRoot`;
        this.carryRoot.name = `${this.options.id}:carryRoot`;
        this.searchGlyphRoot.name = `${this.options.id}:searchGlyphRoot`;
        this.add(this.plateRoot, this.ringRoot, this.columnRoot, this.carryRoot, this.searchGlyphRoot);
        this.buildPlate();
        this.buildRings();
        this.buildVerticalColumn();
        this.buildCarryCore();
        this.buildSearchGlyph();
        this.applyVisualState(true);
    }
    show(immediate = false) {
        this.visible = true;
        if (this.poseState === "stationary") {
            this.mode = "stationary-focus";
        }
        else {
            this.mode = this.options.showCarryGlowWhenGrabbed ? "grabbed-carry-glow" : "hidden";
        }
        this.applyVisualState(immediate);
    }
    hide(immediate = false) {
        this.mode = immediate ? "hidden" : "transitioning";
        this.targetOpacity = 0;
        this.targetIntensity = this.options.hiddenIntensity;
        if (immediate) {
            this.opacity = 0;
            this.intensity = this.options.hiddenIntensity;
            this.visible = false;
            this.mode = "hidden";
            this.updateMaterialUniforms();
        }
    }
    setActive(enabled, immediate = false) {
        if (enabled)
            this.show(immediate);
        else
            this.hide(immediate);
    }
    setTargetCard(cardIndex, cardObject, source = "programmatic", cardFrame) {
        const idx = Math.max(-1, Math.floor(safeFinite(cardIndex, -1)));
        this.activeCardIndex = idx;
        this.targetSource = source;
        this.target = {
            cardIndex: idx,
            source,
            cardObject: cardObject ?? null,
            cardFrame: cardFrame ?? null,
            worldPosition: null,
            timestamp: this.elapsed,
        };
    }
    setTargetFromCardObject(cardIndex, cardObject, source = "programmatic") {
        this.setTargetCard(cardIndex, cardObject, source);
    }
    setTargetFromCardFrame(cardIndex, cardFrame, source = "programmatic") {
        this.activeCardIndex = Math.max(-1, Math.floor(safeFinite(cardIndex, -1)));
        this.targetSource = source;
        this.target = {
            cardIndex: this.activeCardIndex,
            source,
            cardObject: null,
            cardFrame,
            worldPosition: null,
            timestamp: this.elapsed,
        };
    }
    setTargetWorldPosition(cardIndex, worldPosition, source = "programmatic") {
        this.activeCardIndex = Math.max(-1, Math.floor(safeFinite(cardIndex, -1)));
        this.targetSource = source;
        this.target = {
            cardIndex: this.activeCardIndex,
            source,
            cardObject: null,
            cardFrame: null,
            worldPosition: worldPosition.clone(),
            timestamp: this.elapsed,
        };
    }
    clearTarget() {
        this.target = null;
        this.activeCardIndex = -1;
        this.targetSource = "fallback";
        this.hasResolvedTarget = false;
    }
    setPoseState(state, immediate = false) {
        this.poseState = state === "grabbed" || state === "undocked" ? state : "stationary";
        if (this.poseState === "stationary") {
            this.mode = "stationary-focus";
        }
        else {
            this.mode = this.options.showCarryGlowWhenGrabbed ? "grabbed-carry-glow" : "hidden";
        }
        this.applyVisualState(immediate);
    }
    setSizeState(state, immediate = false) {
        this.sizeState = state === "expanded" ? "expanded" : "mini";
        this.applyVisualState(immediate);
    }
    setLayoutMode(mode) {
        const next = mode === "grid" ? "grid" : "rail";
        if (this.layoutMode === next)
            return;
        this.layoutMode = next;
        // Pass 53: explicit rail/grid spotlight coupling. In rail mode the
        // spotlight stays "fixed at the rail center" — semantically that's
        // the world-under-card tracking mode anchored at the active card's
        // world position. In grid mode the spotlight follows the focused
        // card visually — that's card-local-under-card so the spotlight
        // moves with the card object as focus changes. The setTargetFrom*
        // calls in the main loop continue to feed this with the active or
        // focused card; this method only ensures the tracking mode matches
        // the layout mode so rail mode does not chase side cards.
        this.trackingMode = next === "grid" ? "card-local-under-card" : "world-under-card";
    }
    setShapeMode(mode) {
        this.shapeMode = mode === "flat" ? "flat" : "curved";
    }
    setTrackingMode(mode) {
        this.trackingMode = mode;
    }
    setIntensity(value, immediate = false) {
        const v = Math.max(0, safeFinite(value, this.targetIntensity));
        this.targetIntensity = v;
        if (immediate)
            this.intensity = v;
    }
    setExpandedEquivalentScale(value, immediate = false) {
        const v = Math.max(0.05, safeFinite(value, this.options.expandedRadius));
        this.options.expandedRadius = v;
        this.applyVisualState(immediate);
    }
    setSearchMorph(value, immediate = false) {
        const next = THREE.MathUtils.clamp(safeFinite(value, 0), 0, 1);
        this.targetSearchMorph = next;
        if (immediate)
            this.searchMorph = next;
    }
    getActiveCardIndex() {
        return this.activeCardIndex;
    }
    getTargetSource() {
        return this.targetSource;
    }
    getReturnBeaconDockOpeningRadius() {
        return Math.max(0.0001, this.radius * RETURN_BEACON_DOCK_RING_INNER_RADIUS);
    }
    getSnapshot() {
        this.getWorldPosition(_V0);
        return {
            mode: this.mode,
            visible: this.visible,
            activeCardIndex: this.activeCardIndex,
            targetSource: this.targetSource,
            poseState: this.poseState,
            sizeState: this.sizeState,
            layoutMode: this.layoutMode,
            shapeMode: this.shapeMode,
            opacity: this.opacity,
            intensity: this.intensity,
            radius: this.radius,
            searchMorph: this.searchMorph,
            worldPosition: _V0.clone(),
        };
    }
    update(dt, _camera) {
        if (this.disposed)
            return;
        const safeDt = Math.min(0.1, Math.max(0, safeFinite(dt, 0)));
        this.elapsed += safeDt;
        this.resolveTargetWorldPose();
        this.opacity = damp(this.opacity, this.targetOpacity, this.options.opacitySharpness, safeDt);
        this.intensity = damp(this.intensity, this.targetIntensity, this.options.opacitySharpness, safeDt);
        this.radius = damp(this.radius, this.targetRadius, this.options.scaleSharpness, safeDt);
        this.modeT = damp(this.modeT, this.targetModeT, this.options.opacitySharpness, safeDt);
        this.searchMorph = damp(this.searchMorph, this.targetSearchMorph, 14, safeDt);
        if (this.hasResolvedTarget)
            this.applyWorldPose(safeDt);
        const scale = Math.max(0.0001, this.radius);
        this.plateRoot.scale.setScalar(scale);
        this.ringRoot.scale.setScalar(scale);
        this.columnRoot.scale.set(scale, Math.max(0.0001, this.radius), scale);
        this.carryRoot.scale.setScalar(scale * 0.72);
        this.searchGlyphRoot.scale.setScalar(scale);
        if (this.searchGlyphRing && this.searchGlyphRingMaterial) {
            this.searchGlyphRing.visible = this.opacity > 0.002;
            this.searchGlyphRingMaterial.opacity = this.opacity * (0.86 + this.searchMorph * 0.12);
        }
        if (this.searchHandle && this.searchHandleMaterial) {
            const extension = THREE.MathUtils.smoothstep(this.searchMorph, 0, 1);
            this.searchHandle.visible = extension > 0.002 && this.opacity > 0.002;
            this.searchHandleMaterial.uniforms.uMorph.value = extension;
            this.searchHandleMaterial.uniforms.uOpacity.value = this.opacity * 0.98;
        }
        this.updateMaterialUniforms();
        if (this.opacity <= 0.003 && this.targetOpacity <= 0.001) {
            this.visible = false;
            this.mode = "hidden";
        }
        else {
            this.visible = true;
            if (this.mode === "transitioning" && this.targetOpacity > 0.001) {
                this.mode = this.poseState === "stationary" ? "stationary-focus" : "grabbed-carry-glow";
            }
        }
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        disposeObjectTree(this);
        this.allShaderMaterials.length = 0;
    }
    buildPlate() {
        const geom = new THREE.CircleGeometry(1, 128);
        const mat = this.makeRadialMaterial();
        const mesh = new THREE.Mesh(geom, mat);
        mesh.name = `${this.options.id}:softGlassPlate`;
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.renderOrder = this.options.renderOrderBase;
        this.plateRoot.add(mesh);
    }
    buildRings() {
        const ringCount = 4;
        for (let i = 0; i < ringCount; i++) {
            const inner = RETURN_BEACON_DOCK_RING_INNER_RADIUS + i * 0.13;
            const outer = inner + 0.022 + i * 0.004;
            const geom = new THREE.RingGeometry(inner, outer, 128, 2);
            const mat = this.makeRingMaterial(i);
            const mesh = new THREE.Mesh(geom, mat);
            mesh.name = `${this.options.id}:scanRing:${i}`;
            mesh.rotation.x = -Math.PI * 0.5;
            mesh.renderOrder = this.options.renderOrderBase + 4 + i;
            this.ringRoot.add(mesh);
        }
    }
    buildVerticalColumn() {
        const width = 1.15;
        const height = this.options.verticalColumnHeight;
        const geom = new THREE.PlaneGeometry(width, height, 1, 1);
        for (let i = 0; i < 4; i++) {
            const mat = this.makeVerticalGlowMaterial();
            const mesh = new THREE.Mesh(geom, mat);
            mesh.name = `${this.options.id}:verticalGlowSheet:${i}`;
            mesh.position.y = height * 0.5;
            mesh.rotation.y = (i / 4) * Math.PI;
            mesh.renderOrder = this.options.renderOrderBase + 12 + i;
            this.columnRoot.add(mesh);
        }
    }
    buildCarryCore() {
        const geom = new THREE.CircleGeometry(0.44, 64);
        const mat = this.makePulseDotMaterial();
        const mesh = new THREE.Mesh(geom, mat);
        mesh.name = `${this.options.id}:carryCorePulse`;
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.renderOrder = this.options.renderOrderBase + 20;
        this.carryRoot.add(mesh);
    }
    buildSearchGlyph() {
        // PASS69.451: the small persistent O marker is the search glyph body.
        // The Mini Spotlight plate/rings remain completely search-agnostic.
        // Search only completes this existing marker with one pooled handle.
        const ringInner = 0.105;
        const ringOuter = 0.148;
        const ringGeometry = new THREE.RingGeometry(ringInner, ringOuter, 64, 2);
        const ringMaterial = new THREE.MeshBasicMaterial({
            color: this.options.colorAccent.clone(),
            transparent: true,
            opacity: 0,
            depthTest: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
        });
        const ring = new THREE.Mesh(ringGeometry, ringMaterial);
        ring.name = `${this.options.id}:searchGlyphRing`;
        ring.rotation.x = -Math.PI * 0.5;
        ring.position.y = 0.012;
        ring.renderOrder = this.options.renderOrderBase + 9;
        ring.visible = false;
        this.searchGlyphRoot.add(ring);
        this.searchGlyphRing = ring;
        this.searchGlyphRingMaterial = ringMaterial;

        this.buildSearchHandle((ringInner + ringOuter) * 0.5);
    }
    buildSearchHandle(glyphRadius = 0.1265) {
        // The handle starts at the lower-right edge of the small O and reveals
        // outward from that weld point. It never uses the large spotlight scan
        // rings as its circle/body.
        const handleWidth = 0.058;
        const handleLength = 0.30;
        const attachmentOverlap = 0.010;
        const attachmentRadius = Math.max(0.001, glyphRadius - attachmentOverlap);
        const diagonal = Math.SQRT1_2;

        const geometry = new THREE.PlaneGeometry(handleWidth, handleLength, 1, 1);
        geometry.translate(0, handleLength * 0.5, 0);
        geometry.rotateX(Math.PI * 0.5);

        const material = new THREE.ShaderMaterial({
            vertexShader: SearchHandleVertexShader,
            fragmentShader: SearchHandleFragmentShader,
            uniforms: {
                uOpacity: { value: 0 },
                uMorph: { value: 0 },
                uColor: { value: this.options.colorAccent.clone() },
            },
            transparent: true,
            depthTest: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
        });

        const handle = new THREE.Mesh(geometry, material);
        handle.name = `${this.options.id}:searchHandle`;
        handle.position.set(
            attachmentRadius * diagonal,
            0.014,
            attachmentRadius * diagonal,
        );
        handle.rotation.y = Math.PI * 0.25;
        handle.renderOrder = this.options.renderOrderBase + 10;
        handle.visible = false;

        this.searchGlyphRoot.add(handle);
        this.searchHandle = handle;
        this.searchHandleMaterial = material;
    }
    makeRadialMaterial() {
        const mat = makeShaderMaterial(RadialSpotlightVertexShader, RadialSpotlightFragmentShader, {
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uIntensity: { value: 0 },
            uModeT: { value: 0 },
            uColorA: { value: this.options.colorAccent.clone() },
            uColorB: { value: this.options.colorPrimary.clone() },
            uGlassColor: { value: this.options.glassColor.clone() },
        });
        this.allShaderMaterials.push(mat);
        return mat;
    }
    makeRingMaterial(index) {
        const mat = makeShaderMaterial(RingLineVertexShader, RingLineFragmentShader, {
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uIntensity: { value: 0 },
            uRingIndex: { value: index },
            uColorA: { value: this.options.colorAccent.clone() },
            uColorB: { value: this.options.colorSecondary.clone() },
        });
        this.allShaderMaterials.push(mat);
        return mat;
    }
    makeVerticalGlowMaterial() {
        const mat = makeShaderMaterial(VerticalGlowVertexShader, VerticalGlowFragmentShader, {
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uIntensity: { value: 0 },
            uModeT: { value: 0 },
            uColorA: { value: this.options.colorAccent.clone() },
            uColorB: { value: this.options.colorPrimary.clone() },
        });
        this.allShaderMaterials.push(mat);
        return mat;
    }
    makePulseDotMaterial() {
        const mat = makeShaderMaterial(PulseDotVertexShader, PulseDotFragmentShader, {
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uIntensity: { value: 0 },
            uColorA: { value: this.options.colorAccent.clone() },
            uColorB: { value: this.options.colorPrimary.clone() },
        });
        this.allShaderMaterials.push(mat);
        return mat;
    }
    applyVisualState(immediate = false) {
        const isStationary = this.poseState === "stationary";
        const isExpanded = this.sizeState === "expanded";
        if (this.mode === "hidden") {
            this.targetOpacity = 0;
            this.targetIntensity = this.options.hiddenIntensity;
            this.targetRadius = 0.0001;
            this.targetModeT = 1;
        }
        else if (isStationary) {
            this.targetOpacity = this.options.stationaryOpacity;
            this.targetIntensity = isExpanded ? this.options.expandedIntensity : this.options.stationaryIntensity;
            this.targetRadius = isExpanded ? this.options.expandedRadius : this.options.stationaryRadius;
            this.targetModeT = 0;
        }
        else if (this.options.showCarryGlowWhenGrabbed) {
            this.targetOpacity = this.options.carryOpacity;
            this.targetIntensity = this.options.carryIntensity;
            this.targetRadius = this.options.carryRadius;
            this.targetModeT = 1;
        }
        else {
            this.targetOpacity = 0;
            this.targetIntensity = this.options.hiddenIntensity;
            this.targetRadius = 0.0001;
            this.targetModeT = 1;
        }
        if (immediate) {
            this.opacity = this.targetOpacity;
            this.intensity = this.targetIntensity;
            this.radius = this.targetRadius;
            this.modeT = this.targetModeT;
            this.visible = this.opacity > 0.001;
            this.updateMaterialUniforms();
        }
    }
    resolveTargetWorldPose() {
        this.hasResolvedTarget = false;
        const target = this.target;
        if (!target)
            return;
        if (target.worldPosition) {
            this.targetWorldPosition.copy(target.worldPosition);
            this.targetWorldPosition.y += this.options.explicitWorldYOffset;
            this.targetWorldQuaternion.identity();
            this.hasResolvedTarget = true;
            return;
        }
        if (target.cardFrame) {
            this.resolveFromFrame(target.cardFrame);
            return;
        }
        if (target.cardObject) {
            this.resolveFromObject(target.cardObject);
        }
    }
    resolveFromFrame(frame) {
        if (!frame.center)
            return;
        this.targetWorldPosition.copy(frame.center);
        const normal = frame.normal ? _V0.copy(frame.normal).normalize() : _V0.set(0, 0, 1);
        if (this.poseState === "stationary" || this.trackingMode === "world-under-card") {
            this.targetWorldPosition.y += this.options.worldYOffset;
            this.targetWorldQuaternion.identity();
        }
        else {
            this.targetWorldPosition.addScaledVector(normal, this.options.cardForwardOffset);
            this.targetWorldPosition.y += this.options.cardLocalYOffset;
            this.targetWorldQuaternion.identity();
        }
        this.hasResolvedTarget = true;
    }
    resolveFromObject(object) {
        object.getWorldPosition(_V0);
        object.getWorldQuaternion(_Q0);
        if (this.trackingMode === "card-local-under-card" || (this.poseState !== "stationary" && this.options.alignToCardPlaneInCarryMode)) {
            const down = _V1.set(0, -1, 0).applyQuaternion(_Q0).normalize();
            const forward = _V2.set(0, 0, 1).applyQuaternion(_Q0).normalize();
            this.targetWorldPosition.copy(_V0)
                .addScaledVector(down, Math.abs(this.options.cardLocalYOffset))
                .addScaledVector(forward, this.options.cardForwardOffset);
        }
        else {
            this.targetWorldPosition.copy(_V0);
            this.targetWorldPosition.y += this.options.worldYOffset;
        }
        if (this.options.alignToCardYaw && this.poseState !== "stationary") {
            this.targetWorldQuaternion.copy(_Q0);
        }
        else {
            this.targetWorldQuaternion.identity();
        }
        this.hasResolvedTarget = true;
    }
    applyWorldPose(dt) {
        if (!this.parent) {
            this.position.lerp(this.targetWorldPosition, 1 - Math.exp(-this.options.movementSharpness * dt));
            this.quaternion.slerp(this.targetWorldQuaternion, 1 - Math.exp(-this.options.movementSharpness * dt));
            return;
        }
        this.parent.updateMatrixWorld(true);
        _M0.copy(this.parent.matrixWorld).invert();
        _V3.copy(this.targetWorldPosition).applyMatrix4(_M0);
        this.position.lerp(_V3, 1 - Math.exp(-this.options.movementSharpness * dt));
        if (this.poseState === "stationary" || !this.options.alignToCardYaw) {
            this.quaternion.identity();
            return;
        }
        this.parent.getWorldQuaternion(_Q1).invert();
        _Q1.multiply(this.targetWorldQuaternion);
        this.quaternion.slerp(_Q1, 1 - Math.exp(-this.options.movementSharpness * dt));
    }
    updateMaterialUniforms() {
        const pulse = 0.92 + Math.sin(this.elapsed * 2.15) * 0.08;
        for (const mat of this.allShaderMaterials) {
            if (mat.uniforms.uTime)
                mat.uniforms.uTime.value = this.elapsed;
            if (mat.uniforms.uOpacity)
                mat.uniforms.uOpacity.value = this.opacity;
            if (mat.uniforms.uIntensity)
                mat.uniforms.uIntensity.value = this.intensity * pulse;
            if (mat.uniforms.uModeT)
                mat.uniforms.uModeT.value = this.modeT;
        }
        const stationary = this.poseState === "stationary";
        this.plateRoot.visible = this.opacity > 0.002;
        this.ringRoot.visible = this.opacity > 0.002;
        this.columnRoot.visible = stationary && this.opacity > 0.02;
        this.carryRoot.visible = !stationary && this.opacity > 0.02;
        const scanRotation = this.elapsed * (stationary ? 0.12 : 0.22);
        this.ringRoot.rotation.y = scanRotation;
        this.carryRoot.rotation.y = -scanRotation * 1.7;
    }
}
export default SpatialCardRailMiniSpotlight;
