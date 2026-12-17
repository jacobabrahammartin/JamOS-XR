import * as THREE from 'three';

const DEFAULT_MAX_SOURCES = 3;
const DEFAULT_CONFIG = Object.freeze({
    enabled: true,
    visible: true,
    xrSessionActive: false,
    maxSources: DEFAULT_MAX_SOURCES,
    duration: 1.2,
    maxRadius: 0.84,
    softness: 0.105,
    strength: 0.92,
    anisotropy: 0.46,
    prePressure: 0.086,
    dimpleRadius: 0.138,
    dimpleDecay: 5.4,
    fieldDisplacementMeters: 0.042,
    dimpleStrength: 1.08,
    crestStrength: 0.96,
    echoStrength: 0.36,
    resealStrength: 0.28,
    carrierOpacity: 0.42,
    carrierDepthScale: 1.08,
    prismA: 0xfff3de,
    prismB: 0xbad8ff,
    clearCore: 0xffffff,
    minSourceIntervalSeconds: 0.16,
});

const UP = new THREE.Vector3(0, 1, 0);

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function smooth01(value) {
    const t = clamp01(value);
    return t * t * (3 - 2 * t);
}

function gaussian(value, width) {
    const w = Math.max(0.0001, Math.abs(width));
    const x = value / w;
    return Math.exp(-(x * x));
}

function nowSeconds() {
    try { return performance.now() * 0.001; }
    catch { return Date.now() * 0.001; }
}

function normalizeConfig(options = {}) {
    const merged = { ...DEFAULT_CONFIG, ...(options || {}) };
    const maxRadiusInput = merged.maxRadius ?? merged.radius;
    return {
        ...merged,
        maxSources: Math.max(1, Math.min(6, Math.floor(merged.maxSources ?? DEFAULT_MAX_SOURCES))),
        duration: Math.max(0.22, Number(merged.duration) || DEFAULT_CONFIG.duration),
        maxRadius: Math.max(0.12, Number(maxRadiusInput) || DEFAULT_CONFIG.maxRadius),
        softness: Math.max(0.018, Number(merged.softness) || DEFAULT_CONFIG.softness),
        strength: Math.max(0, Number(merged.strength) || DEFAULT_CONFIG.strength),
        anisotropy: THREE.MathUtils.clamp(Number(merged.anisotropy) || DEFAULT_CONFIG.anisotropy, 0, 1.25),
        prePressure: THREE.MathUtils.clamp(Number(merged.prePressure) || DEFAULT_CONFIG.prePressure, 0, 0.22),
        dimpleRadius: Math.max(0.035, Number(merged.dimpleRadius) || DEFAULT_CONFIG.dimpleRadius),
        dimpleDecay: Math.max(0.1, Number(merged.dimpleDecay) || DEFAULT_CONFIG.dimpleDecay),
        fieldDisplacementMeters: Math.max(0, Number(merged.fieldDisplacementMeters) || DEFAULT_CONFIG.fieldDisplacementMeters),
        dimpleStrength: THREE.MathUtils.clamp(Number(merged.dimpleStrength) || DEFAULT_CONFIG.dimpleStrength, 0, 2),
        crestStrength: THREE.MathUtils.clamp(Number(merged.crestStrength) || DEFAULT_CONFIG.crestStrength, 0, 2),
        echoStrength: THREE.MathUtils.clamp(Number(merged.echoStrength) || DEFAULT_CONFIG.echoStrength, 0, 1.25),
        resealStrength: THREE.MathUtils.clamp(Number(merged.resealStrength) || DEFAULT_CONFIG.resealStrength, 0, 1),
        carrierOpacity: THREE.MathUtils.clamp(Number(merged.carrierOpacity) || DEFAULT_CONFIG.carrierOpacity, 0, 1),
        carrierDepthScale: THREE.MathUtils.clamp(Number(merged.carrierDepthScale) || DEFAULT_CONFIG.carrierDepthScale, 0.35, 2),
        minSourceIntervalSeconds: Math.max(0, Number(merged.minSourceIntervalSeconds) || DEFAULT_CONFIG.minSourceIntervalSeconds),
    };
}

const REALITY_BEND_VERTEX = /* glsl */ `
varying vec3 vLocalNormal;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vShearNoise;

uniform float uAge;
uniform float uDuration;
uniform float uStrength;
uniform float uShellKind;
uniform float uShellPulse;
uniform float uCarrierOpacity;
uniform float uDepthScale;
uniform float uPhaseBias;

float jamosHash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec3 n = normalize(position);
  float phase = clamp(uAge / max(0.0001, uDuration), 0.0, 1.0);
  float shellKind = clamp(uShellKind, 0.0, 1.0);
  float longitudinal = sin((n.y * mix(7.0, 12.0, shellKind)) - (phase * 17.0) + uPhaseBias);
  float cross = sin((n.x * 7.0) + (n.z * 5.0) + (phase * 11.0) - uPhaseBias * 0.5);
  float shellBias = mix(0.007, 0.027, shellKind) * uDepthScale;
  float dimpleInversion = mix(-0.54, 1.0, shellKind);
  float microShear = sin((n.x + n.z) * 14.0 + phase * 19.0 + uPhaseBias) * 0.36;
  vec3 displaced = position + n * (longitudinal * cross + microShear * shellKind) * shellBias * uStrength * uShellPulse * dimpleInversion;
  vec4 world = modelMatrix * vec4(displaced, 1.0);
  vLocalNormal = n;
  vWorldNormal = normalize(mat3(modelMatrix) * n);
  vViewDir = normalize(cameraPosition - world.xyz);
  vShearNoise = jamosHash31((n * 15.0) + vec3(phase * 3.0, phase * 5.0, phase * 7.0));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
`;

const REALITY_BEND_FRAGMENT = /* glsl */ `
varying vec3 vLocalNormal;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vShearNoise;

uniform float uAge;
uniform float uDuration;
uniform float uStrength;
uniform float uShellKind;
uniform float uShellPulse;
uniform float uCarrierOpacity;
uniform float uDepthScale;
uniform vec3 uPrismA;
uniform vec3 uPrismB;
uniform vec3 uClearCore;

void main() {
  float phase = clamp(uAge / max(0.0001, uDuration), 0.0, 1.0);
  float shellKind = clamp(uShellKind, 0.0, 1.0);
  float fade = pow(1.0 - phase, 1.18);
  float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 2.08);
  float contour = smoothstep(0.10, 0.84, fresnel);
  float crestGate = smoothstep(0.16, 0.68, phase) * (1.0 - smoothstep(0.84, 1.0, phase));
  float dimpleGate = 1.0 - smoothstep(0.18, 0.42, phase);
  float resealGate = smoothstep(0.74, 0.92, phase) * (1.0 - smoothstep(0.96, 1.0, phase));
  float shear = smoothstep(0.76, 1.0, vShearNoise + abs(sin(vLocalNormal.y * 17.0 + uAge * 19.0)) * 0.2);
  vec3 prism = mix(uPrismA, uPrismB, clamp((vLocalNormal.x + vLocalNormal.z + 2.0) * 0.25, 0.0, 1.0));
  vec3 color = mix(uClearCore, prism, 0.14 + shear * 0.29 + crestGate * 0.09 + resealGate * 0.06);
  color += prism * contour * (0.28 + crestGate * 0.17 + resealGate * 0.06);
  color += uClearCore * dimpleGate * contour * 0.08;
  float alphaBase = mix(0.118, 0.052, shellKind);
  float alpha = (contour * alphaBase + shear * 0.019 + crestGate * 0.012 + resealGate * 0.018) * fade * uStrength * uShellPulse * uCarrierOpacity;
  if (alpha <= 0.001) discard;
  gl_FragColor = vec4(color, alpha);
}
`;

function createRealityBendMaterial(kind, config) {
    const material = new THREE.ShaderMaterial({
        vertexShader: REALITY_BEND_VERTEX,
        fragmentShader: REALITY_BEND_FRAGMENT,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
        uniforms: {
            uAge: { value: 0 },
            uDuration: { value: config.duration },
            uStrength: { value: 0 },
            uShellKind: { value: kind },
            uShellPulse: { value: 0 },
            uCarrierOpacity: { value: config.carrierOpacity },
            uDepthScale: { value: config.carrierDepthScale },
            uPhaseBias: { value: kind * 1.37 },
            uPrismA: { value: new THREE.Color(config.prismA) },
            uPrismB: { value: new THREE.Color(config.prismB) },
            uClearCore: { value: new THREE.Color(config.clearCore) },
        },
    });
    material.name = `XRRealityBendRippleEffect_ShellMaterial_${kind}`;
    return material;
}

export class XRRealityBendRippleEffect {
    group = new THREE.Group();
    config;
    disposed = false;
    userEnabled = true;
    runtimeEnabled = true;
    visible = true;
    xrSessionActive = false;
    activeCount = 0;
    currentTime = 0;
    lastEmitAt = -Infinity;
    sources = [];
    shellGeometry;
    tmpVec = new THREE.Vector3();
    tmpRadial = new THREE.Vector3();
    tmpDir = new THREE.Vector3();
    tmpPressure = { directional: 0, radial: 0, energy: 0, dimple: 0, crest: 0, echo: 0, pre: 0, boundary: 0, reseal: 0 };
    tmpFieldSample = {
        displacement: new THREE.Vector3(),
        energy: 0,
        pressure: 0,
        slope: 0,
        dimple: 0,
        crest: 0,
        echo: 0,
        pre: 0,
        boundary: 0,
        directional: 0,
        radial: 0,
        reseal: 0,
    };
    diagnostics = {
        pass: 'PASS69.495-opt-in-responder-registry-environment-surface-reaction',
        lastReason: 'constructor',
        lastEmitReason: '',
        lastRejectedReason: '',
    };

    constructor(options = {}) {
        this.config = normalizeConfig(options);
        this.userEnabled = this.config.enabled !== false;
        this.visible = this.config.visible !== false;
        this.xrSessionActive = this.config.xrSessionActive === true;
        this.currentTime = nowSeconds();
        this.group.name = 'XRRealityBendRippleEffect';
        this.group.visible = false;
        this.group.userData.jamosXRRealityBendProtected = true;
        this.group.userData.jamosXRRealityBendSystem = true;
        this.group.userData.jamosXRNoRenderedPixels = false;
        this.shellGeometry = new THREE.SphereGeometry(1, 36, 18);
        for (let i = 0; i < this.config.maxSources; i++) {
            this.sources.push(this.createSourceSlot(i));
        }
        this.reconcileVisibility('constructor');
    }

    createSourceSlot(index) {
        const root = new THREE.Group();
        root.name = `XRRealityBendRippleEffect_Source_${index}`;
        root.visible = false;
        root.userData.jamosXRRealityBendProtected = true;
        const dimple = new THREE.Mesh(this.shellGeometry, createRealityBendMaterial(0.0, this.config));
        const crest = new THREE.Mesh(this.shellGeometry, createRealityBendMaterial(0.45, this.config));
        const echo = new THREE.Mesh(this.shellGeometry, createRealityBendMaterial(0.84, this.config));
        const reseal = new THREE.Mesh(this.shellGeometry, createRealityBendMaterial(1.0, this.config));
        dimple.name = `XRRealityBendRippleEffect_Dimple_${index}`;
        crest.name = `XRRealityBendRippleEffect_Crest_${index}`;
        echo.name = `XRRealityBendRippleEffect_Echo_${index}`;
        reseal.name = `XRRealityBendRippleEffect_Reseal_${index}`;
        dimple.userData.jamosXRRealityBendCarrierLayer = 'dimple';
        crest.userData.jamosXRRealityBendCarrierLayer = 'crest';
        echo.userData.jamosXRRealityBendCarrierLayer = 'echo';
        reseal.userData.jamosXRRealityBendCarrierLayer = 'reseal';
        for (const mesh of [dimple, crest, echo, reseal]) {
            mesh.frustumCulled = true;
            mesh.renderOrder = 4760 + index;
            mesh.userData.jamosXRRealityBendProtected = true;
            mesh.raycast = () => {};
            root.add(mesh);
        }
        this.group.add(root);
        return {
            id: index,
            active: false,
            root,
            dimple,
            crest,
            echo,
            reseal,
            origin: new THREE.Vector3(),
            direction: new THREE.Vector3(0, 0, -1),
            startedAt: -Infinity,
            duration: this.config.duration,
            radius: this.config.maxRadius,
            maxRadius: this.config.maxRadius,
            softness: this.config.softness,
            strength: 0,
            anisotropy: this.config.anisotropy,
            sourceKind: 'unknown',
            sourceId: '',
            priority: 0,
            phase: 'idle',
        };
    }

    attach(parent) {
        if (this.disposed || !parent)
            return false;
        if (this.group.parent !== parent)
            parent.add(this.group);
        this.reconcileVisibility('attach');
        return true;
    }

    detach() {
        this.group.parent?.remove(this.group);
        this.reconcileVisibility('detach');
    }

    setUserEnabled(enabled, reason = 'user-enabled') {
        if (this.disposed)
            return false;
        const next = enabled === true;
        if (this.userEnabled === next)
            return this.userEnabled;
        this.userEnabled = next;
        if (!next)
            this.clear(`${reason}:disabled`);
        this.reconcileVisibility(reason);
        return this.userEnabled;
    }

    setRuntimeEnabled(enabled, reason = 'runtime-enabled') {
        if (this.disposed)
            return false;
        const next = enabled === true;
        if (this.runtimeEnabled === next)
            return this.runtimeEnabled;
        this.runtimeEnabled = next;
        if (!next)
            this.clear(`${reason}:disabled`);
        this.reconcileVisibility(reason);
        return this.runtimeEnabled;
    }

    setVisible(visible, reason = 'visible') {
        if (this.disposed)
            return false;
        this.visible = visible === true;
        if (!this.visible)
            this.clear(`${reason}:hidden`);
        this.reconcileVisibility(reason);
        return this.visible;
    }

    setXRSessionActive(active, reason = 'xr-session') {
        if (this.disposed)
            return false;
        const next = active === true;
        if (this.xrSessionActive === next)
            return this.xrSessionActive;
        this.xrSessionActive = next;
        if (!next)
            this.clear(`${reason}:inactive`);
        this.reconcileVisibility(reason);
        return this.xrSessionActive;
    }

    setTuning(patch = {}, reason = 'tuning') {
        if (this.disposed || !patch || typeof patch !== 'object')
            return this.getTuning();
        this.config = normalizeConfig({ ...this.config, ...patch });
        for (const source of this.sources) {
            source.duration = Math.max(source.duration, this.config.duration);
            for (const mesh of [source.dimple, source.crest, source.echo, source.reseal]) {
                const uniforms = mesh.material?.uniforms;
                if (!uniforms)
                    continue;
                uniforms.uDuration.value = this.config.duration;
                uniforms.uCarrierOpacity.value = this.config.carrierOpacity;
                uniforms.uDepthScale.value = this.config.carrierDepthScale;
                uniforms.uPrismA.value.set(this.config.prismA);
                uniforms.uPrismB.value.set(this.config.prismB);
                uniforms.uClearCore.value.set(this.config.clearCore);
            }
        }
        this.diagnostics.lastReason = reason;
        return this.getTuning();
    }

    getTuning() {
        return {
            duration: this.config.duration,
            radius: this.config.maxRadius,
            maxRadius: this.config.maxRadius,
            softness: this.config.softness,
            strength: this.config.strength,
            anisotropy: this.config.anisotropy,
            prePressure: this.config.prePressure,
            dimpleRadius: this.config.dimpleRadius,
            dimpleDecay: this.config.dimpleDecay,
            fieldDisplacementMeters: this.config.fieldDisplacementMeters,
            dimpleStrength: this.config.dimpleStrength,
            crestStrength: this.config.crestStrength,
            echoStrength: this.config.echoStrength,
            resealStrength: this.config.resealStrength,
            carrierOpacity: this.config.carrierOpacity,
            carrierDepthScale: this.config.carrierDepthScale,
            minSourceIntervalSeconds: this.config.minSourceIntervalSeconds,
        };
    }

    canEmit() {
        return !this.disposed && this.userEnabled && this.runtimeEnabled && this.xrSessionActive;
    }

    canRender() {
        return this.canEmit() && this.visible;
    }

    findSourceSlot(sourceId, priority) {
        let inactive = null;
        let lowest = null;
        for (const source of this.sources) {
            if (source.sourceId === sourceId)
                return source;
            if (!source.active && inactive === null)
                inactive = source;
            if (source.active && (lowest === null || source.priority < lowest.priority))
                lowest = source;
        }
        if (inactive)
            return inactive;
        if (lowest && lowest.priority <= priority)
            return lowest;
        return null;
    }

    emit(event = {}) {
        if (!this.canEmit()) {
            this.diagnostics.lastRejectedReason = 'effect-disabled';
            return false;
        }
        const origin = event.origin;
        if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z)) {
            this.diagnostics.lastRejectedReason = 'invalid-origin';
            return false;
        }
        const startedAt = Number.isFinite(event.startedAt) ? event.startedAt : nowSeconds();
        if (startedAt - this.lastEmitAt < this.config.minSourceIntervalSeconds && event.bypassInterval !== true) {
            this.diagnostics.lastRejectedReason = 'effect-min-source-interval';
            return false;
        }
        const sourceId = String(event.sourceId || 'controller');
        const priority = Math.max(0, Number(event.priority) || 1);
        const slot = this.findSourceSlot(sourceId, priority);
        if (!slot) {
            this.diagnostics.lastRejectedReason = 'effect-no-source-slot';
            return false;
        }
        this.lastEmitAt = startedAt;
        slot.origin.copy(origin);
        const direction = event.direction;
        if (direction && Number.isFinite(direction.x) && Number.isFinite(direction.y) && Number.isFinite(direction.z) && direction.lengthSq() > 0.000001)
            slot.direction.copy(direction).normalize();
        else
            slot.direction.set(0, 0, -1);
        slot.startedAt = startedAt;
        slot.duration = Math.max(0.22, Number(event.duration) || this.config.duration);
        slot.maxRadius = Math.max(0.12, Number(event.maxRadius ?? event.radius) || this.config.maxRadius);
        slot.softness = Math.max(0.018, Number(event.softness) || this.config.softness);
        slot.strength = Math.max(0, Number(event.strength) || this.config.strength);
        slot.anisotropy = THREE.MathUtils.clamp(Number(event.anisotropy) || this.config.anisotropy, 0, 1.25);
        slot.sourceKind = String(event.sourceKind || 'controller-cursor');
        slot.sourceId = sourceId;
        slot.priority = priority;
        slot.phase = String(event.phase || 'controller_cursor:pre_pull-dimple-flight_crest-echo-reseal');
        slot.active = true;
        slot.root.visible = true;
        slot.root.position.copy(slot.origin);
        slot.root.quaternion.setFromUnitVectors(UP, slot.direction);
        slot.root.userData.jamosXRRealityBendRippleSourceKind = slot.sourceKind;
        slot.root.userData.jamosXRRealityBendRipplePhase = slot.phase;
        this.activeCount = 0;
        for (const source of this.sources)
            if (source.active)
                this.activeCount += 1;
        this.diagnostics.lastEmitReason = String(event.reason || event.phase || 'controller-cursor');
        this.diagnostics.lastRejectedReason = '';
        this.reconcileVisibility('emit');
        return true;
    }

    hasActiveSource(sourceId, absoluteTime = nowSeconds()) {
        const time = Number.isFinite(absoluteTime) ? absoluteTime : nowSeconds();
        for (const source of this.sources) {
            if (!source.active || source.sourceId !== sourceId)
                continue;
            const age = time - source.startedAt;
            return Number.isFinite(age) && age >= 0 && age < source.duration;
        }
        return false;
    }

    cancelSource(sourceId, reason = 'cancel-source') {
        let changed = false;
        for (const source of this.sources) {
            if (!source.active || source.sourceId !== sourceId)
                continue;
            source.active = false;
            source.root.visible = false;
            source.strength = 0;
            source.priority = 0;
            for (const mesh of [source.dimple, source.crest, source.echo, source.reseal]) {
                mesh.visible = false;
                const uniforms = mesh.material?.uniforms;
                if (uniforms) {
                    uniforms.uStrength.value = 0;
                    uniforms.uShellPulse.value = 0;
                }
            }
            changed = true;
        }
        if (!changed)
            return false;
        this.activeCount = this.sources.reduce((count, source) => count + Number(source.active), 0);
        this.diagnostics.lastReason = reason;
        this.reconcileVisibility(reason);
        return true;
    }

    retargetSource(sourceId, origin, direction) {
        if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z))
            return false;
        for (const source of this.sources) {
            if (!source.active || source.sourceId !== sourceId)
                continue;
            source.origin.copy(origin);
            if (direction && Number.isFinite(direction.x) && Number.isFinite(direction.y) && Number.isFinite(direction.z) && direction.lengthSq() > 0.000001)
                source.direction.copy(direction).normalize();
            source.root.position.copy(source.origin);
            source.root.quaternion.setFromUnitVectors(UP, source.direction);
            return true;
        }
        return false;
    }

    sampleSourceFieldAt(sourceId, worldPoint, out = this.tmpFieldSample, absoluteTime = nowSeconds()) {
        const sample = this.resetFieldSample(out);
        if (!worldPoint)
            return sample;
        const time = Number.isFinite(absoluteTime) ? absoluteTime : nowSeconds();
        for (const source of this.sources) {
            if (!source.active || source.sourceId !== sourceId)
                continue;
            const age = time - source.startedAt;
            if (!Number.isFinite(age) || age < 0 || age >= source.duration)
                return sample;
            const pressure = this.evaluateSourcePressure(source, worldPoint, age, this.tmpDir, this.tmpRadial, this.tmpPressure);
            sample.energy = pressure.energy;
            sample.pressure = pressure.directional;
            sample.slope = pressure.radial;
            sample.dimple = pressure.dimple;
            sample.crest = pressure.crest;
            sample.echo = pressure.echo;
            sample.pre = pressure.pre;
            sample.boundary = pressure.boundary;
            sample.reseal = pressure.reseal;
            sample.directional = pressure.directional;
            sample.radial = pressure.radial;
            return sample;
        }
        return sample;
    }

    clear(reason = 'clear') {
        for (const source of this.sources) {
            source.active = false;
            source.root.visible = false;
            source.strength = 0;
            source.priority = 0;
            for (const mesh of [source.dimple, source.crest, source.echo, source.reseal]) {
                mesh.visible = false;
                const uniforms = mesh.material?.uniforms;
                if (uniforms) {
                    uniforms.uStrength.value = 0;
                    uniforms.uShellPulse.value = 0;
                }
            }
        }
        this.activeCount = 0;
        this.diagnostics.lastReason = reason;
        this.reconcileVisibility(reason);
    }

    hasActiveWork() {
        return this.canRender() && this.activeCount > 0;
    }

    update(absoluteTime = nowSeconds()) {
        if (this.disposed)
            return;
        this.currentTime = Number.isFinite(absoluteTime) ? absoluteTime : nowSeconds();
        if (!this.canRender()) {
            if (this.activeCount > 0)
                this.clear('update-disabled');
            this.reconcileVisibility('update-disabled');
            return;
        }
        let active = 0;
        for (const source of this.sources) {
            if (!source.active)
                continue;
            const age = this.currentTime - source.startedAt;
            if (!Number.isFinite(age) || age < 0 || age >= source.duration) {
                source.active = false;
                source.root.visible = false;
                continue;
            }
            active += 1;
            this.updateSourceVisual(source, age);
        }
        this.activeCount = active;
        this.reconcileVisibility('update');
    }

    updateSourceVisual(source, age) {
        const phase = clamp01(age / source.duration);
        const eased = smooth01(phase);
        const fade = Math.pow(1 - phase, 1.12);
        const radius = THREE.MathUtils.clamp(source.maxRadius * (0.045 + eased * 0.955), 0.024, source.maxRadius);
        const echoRadius = THREE.MathUtils.clamp(source.maxRadius * (0.25 + eased * 0.55), 0.024, source.maxRadius * 0.82);
        const resealRadius = THREE.MathUtils.clamp(source.maxRadius * (0.86 + smooth01(Math.max(0, phase - 0.72) / 0.28) * 0.11), 0.024, source.maxRadius);
        const dimpleGate = 1 - smooth01((phase - 0.16) / 0.28);
        const crestGate = Math.sin(Math.min(1, phase * 1.08) * Math.PI);
        const echoGate = Math.sin(Math.min(1, Math.max(0, phase - 0.18) / 0.72) * Math.PI);
        const resealGate = gaussian(phase - 0.88, 0.13);
        const dimplePulse = Math.exp(-age * this.config.dimpleDecay) * source.strength * this.config.dimpleStrength * dimpleGate;
        const crestPulse = crestGate * fade * source.strength * this.config.crestStrength;
        const echoPulse = echoGate * Math.pow(1 - phase, 1.28) * source.strength * this.config.echoStrength;
        const resealPulse = resealGate * Math.pow(1 - phase, 0.72) * source.strength * this.config.resealStrength;
        this.applyShell(source.dimple, source, age, this.config.dimpleRadius * (1 + phase * 0.52), dimplePulse, 1.0, 0.34 + source.anisotropy * 0.14);
        this.applyShell(source.crest, source, age, radius, crestPulse, 1.0, (1 + source.anisotropy * 0.92) * this.config.carrierDepthScale);
        this.applyShell(source.echo, source, age, echoRadius, echoPulse, 0.96, (1 + source.anisotropy * 0.58) * this.config.carrierDepthScale);
        this.applyShell(source.reseal, source, age, resealRadius, resealPulse, 1.02, (1 + source.anisotropy * 0.28) * this.config.carrierDepthScale);
    }

    applyShell(mesh, source, age, radius, pulse, radialScale = 1, axialScale = 1) {
        const show = pulse > 0.002 && radius > 0.002;
        mesh.visible = show;
        if (!show)
            return;
        const radial = radius * Math.max(0.1, radialScale);
        const axial = radius * Math.max(0.1, axialScale);
        mesh.scale.set(radial, axial, radial);
        const uniforms = mesh.material.uniforms;
        uniforms.uAge.value = age;
        uniforms.uDuration.value = source.duration;
        uniforms.uStrength.value = source.strength;
        uniforms.uCarrierOpacity.value = this.config.carrierOpacity;
        uniforms.uDepthScale.value = this.config.carrierDepthScale;
        uniforms.uShellPulse.value = THREE.MathUtils.clamp(pulse, 0, 1.45);
    }

    resetFieldSample(out) {
        const sample = out ?? this.tmpFieldSample;
        if (!sample.displacement)
            sample.displacement = new THREE.Vector3();
        sample.displacement.set(0, 0, 0);
        sample.energy = 0;
        sample.pressure = 0;
        sample.slope = 0;
        sample.dimple = 0;
        sample.crest = 0;
        sample.echo = 0;
        sample.pre = 0;
        sample.boundary = 0;
        sample.directional = 0;
        sample.radial = 0;
        sample.reseal = 0;
        return sample;
    }

    sampleFieldAt(worldPoint, out = this.tmpFieldSample, options = {}) {
        const sample = this.resetFieldSample(out);
        if (!this.hasActiveWork() || !worldPoint)
            return sample;
        const maxDisplacement = Math.max(0, Number(options.maxDisplacement ?? this.config.fieldDisplacementMeters) || 0);
        for (const source of this.sources) {
            if (!source.active)
                continue;
            const age = this.currentTime - source.startedAt;
            if (!Number.isFinite(age) || age < 0 || age >= source.duration)
                continue;
            const pressure = this.evaluateSourcePressure(source, worldPoint, age, this.tmpDir, this.tmpRadial, this.tmpPressure);
            sample.energy = Math.max(sample.energy, pressure.energy);
            sample.pressure += pressure.directional;
            sample.slope += pressure.radial;
            sample.dimple = Math.max(sample.dimple, pressure.dimple);
            sample.crest = Math.max(sample.crest, pressure.crest);
            sample.echo = Math.max(sample.echo, pressure.echo);
            sample.pre = Math.max(sample.pre, pressure.pre);
            sample.boundary = Math.max(sample.boundary, pressure.boundary);
            sample.reseal = Math.max(sample.reseal, pressure.reseal);
            sample.directional += pressure.directional;
            sample.radial += pressure.radial;
            if (maxDisplacement > 0) {
                sample.displacement.addScaledVector(this.tmpDir, pressure.directional * maxDisplacement);
                sample.displacement.addScaledVector(this.tmpRadial, pressure.radial * maxDisplacement);
            }
        }
        sample.energy = THREE.MathUtils.clamp(sample.energy, 0, 1.75);
        return sample;
    }

    evaluateSourcePressure(source, worldPoint, age, outDirection, outRadial, outPressure = this.tmpPressure) {
        outPressure.directional = 0;
        outPressure.radial = 0;
        outPressure.energy = 0;
        outPressure.dimple = 0;
        outPressure.crest = 0;
        outPressure.echo = 0;
        outPressure.pre = 0;
        outPressure.boundary = 0;
        outPressure.reseal = 0;
        const delta = this.tmpVec.subVectors(worldPoint, source.origin);
        const forward = delta.dot(source.direction);
        outDirection.copy(source.direction);
        outRadial.copy(delta).addScaledVector(source.direction, -forward);
        const radialLength = outRadial.length();
        if (radialLength > 0.000001)
            outRadial.multiplyScalar(1 / radialLength);
        else
            outRadial.copy(source.direction);
        const stretchedForward = forward / Math.max(0.1, 1 + source.anisotropy);
        const d = Math.sqrt((radialLength * radialLength) + (stretchedForward * stretchedForward));
        const phase = clamp01(age / source.duration);
        const fade = Math.pow(1 - phase, 1.35) * source.strength;
        const boundary = 1 - smooth01((d - (source.maxRadius - source.softness * 2.0)) / Math.max(0.0001, source.softness * 2.0));
        outPressure.boundary = boundary;
        if (boundary <= 0.0001 || fade <= 0.0001)
            return outPressure;
        const waveRadius = source.maxRadius * (0.05 + smooth01(phase) * 0.95);
        const dimple = gaussian(d, this.config.dimpleRadius) * Math.exp(-age * this.config.dimpleDecay) * this.config.dimpleStrength;
        const crest = gaussian(d - waveRadius, source.softness) * this.config.crestStrength;
        const echo = gaussian(d - waveRadius * 0.61, source.softness * 1.5) * this.config.echoStrength;
        const pre = gaussian(d - waveRadius * 1.1, source.softness * 1.68) * this.config.prePressure;
        const reseal = gaussian(phase - 0.88, 0.15) * this.config.resealStrength;
        const slopeBias = (crest - dimple * 0.34 + echo * 0.72 - pre * 0.72 + reseal * -0.11) * fade * boundary;
        const directionalPull = ((pre * -0.34) + (dimple * 0.22) + (crest * 0.18) + (reseal * -0.09)) * fade * boundary;
        outPressure.directional = directionalPull;
        outPressure.radial = slopeBias;
        outPressure.dimple = dimple * fade * boundary;
        outPressure.crest = crest * fade * boundary;
        outPressure.echo = echo * fade * boundary;
        outPressure.pre = pre * fade * boundary;
        outPressure.reseal = reseal * fade * boundary;
        outPressure.energy = Math.abs(slopeBias) + Math.abs(directionalPull) + (outPressure.dimple * 0.34) + (outPressure.crest * 0.86) + (outPressure.echo * 0.42) + (outPressure.pre * 0.18) + (outPressure.reseal * 0.14);
        return outPressure;
    }

    reconcileVisibility(reason = 'reconcile') {
        const show = this.canRender() && this.activeCount > 0;
        this.group.visible = show;
        this.group.userData.jamosXRRealityBendRippleState = {
            reason,
            userEnabled: this.userEnabled,
            runtimeEnabled: this.runtimeEnabled,
            visible: this.visible,
            xrSessionActive: this.xrSessionActive,
            activeCount: this.activeCount,
            disposed: this.disposed,
        };
    }

    getDiagnostics() {
        return {
            pass: this.diagnostics.pass,
            userEnabled: this.userEnabled,
            runtimeEnabled: this.runtimeEnabled,
            visible: this.visible,
            xrSessionActive: this.xrSessionActive,
            activeCount: this.activeCount,
            maxSources: this.sources.length,
            disposed: this.disposed,
            lastReason: this.diagnostics.lastReason,
            lastEmitReason: this.diagnostics.lastEmitReason,
            lastRejectedReason: this.diagnostics.lastRejectedReason,
            tuning: this.getTuning(),
        };
    }

    dispose() {
        if (this.disposed)
            return;
        this.clear('dispose');
        this.disposed = true;
        this.group.parent?.remove(this.group);
        for (const source of this.sources) {
            for (const mesh of [source.dimple, source.crest, source.echo, source.reseal]) {
                try { mesh.material?.dispose?.(); } catch { }
            }
        }
        try { this.shellGeometry.dispose(); } catch { }
        this.sources.length = 0;
        this.group.clear();
    }
}
