import * as THREE from 'three';

const DEFAULT_MAX_SOURCES = 3;
const DEFAULT_CONFIG = Object.freeze({
    enabled: true,
    visible: true,
    maxSources: DEFAULT_MAX_SOURCES,
    duration: 0.92,
    maxRadius: 0.88,
    softness: 0.105,
    strength: 1.0,
    anisotropy: 0.42,
    prePressure: 0.085,
    dimpleRadius: 0.18,
    dimpleDecay: 4.8,
    crestSpeedBias: 1.0,
    fieldDisplacementMeters: 0.038,
    prismA: 0xfff0c8,
    prismB: 0xb8d7ff,
    clearCore: 0xf9fbff,
});

const UP = new THREE.Vector3(0, 1, 0);

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function smooth01(value) {
    const t = clamp01(value);
    return t * t * (3 - (2 * t));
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

const REALITY_BEND_SHELL_VERTEX = /* glsl */ `
varying vec3 vLocalNormal;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vPhaseNoise;

uniform float uAge;
uniform float uDuration;
uniform float uStrength;
uniform float uShellKind;
uniform float uShellPulse;

float jamosHash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec3 normalLocal = normalize(position);
  float phase = clamp(uAge / max(0.0001, uDuration), 0.0, 1.0);
  float ripple = sin((normalLocal.x * 8.0) + (normalLocal.y * 5.0) - (phase * 17.0));
  float cross = sin((normalLocal.z * 11.0) - (normalLocal.x * 3.0) + (phase * 13.0));
  float shellBias = mix(0.008, 0.026, clamp(uShellKind, 0.0, 1.0));
  vec3 displaced = position + normalLocal * (ripple * cross * shellBias * uStrength * uShellPulse);

  vec4 world = modelMatrix * vec4(displaced, 1.0);
  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
  vLocalNormal = normalLocal;
  vWorldNormal = normalize(mat3(modelMatrix) * normalLocal);
  vViewDir = normalize(cameraPosition - world.xyz);
  vPhaseNoise = jamosHash31(normalLocal * 17.0 + vec3(phase * 3.0));
  gl_Position = projectionMatrix * mv;
}
`;

const REALITY_BEND_SHELL_FRAGMENT = /* glsl */ `
varying vec3 vLocalNormal;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vPhaseNoise;

uniform float uAge;
uniform float uDuration;
uniform float uStrength;
uniform float uShellKind;
uniform float uShellPulse;
uniform vec3 uPrismA;
uniform vec3 uPrismB;
uniform vec3 uClearCore;

void main() {
  float phase = clamp(uAge / max(0.0001, uDuration), 0.0, 1.0);
  float fade = pow(1.0 - phase, 1.55);
  float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), normalize(vViewDir))), 2.25);
  float contour = smoothstep(0.18, 0.82, fresnel);
  float scan = sin((vLocalNormal.x * 13.0) + (vLocalNormal.y * 7.0) + (uAge * 18.0));
  float microShear = smoothstep(0.78, 1.0, vPhaseNoise + abs(scan) * 0.18);
  vec3 prism = mix(uPrismA, uPrismB, clamp((vLocalNormal.x + 1.0) * 0.5, 0.0, 1.0));
  vec3 color = mix(uClearCore, prism, 0.28 + (microShear * 0.28));
  color += prism * contour * 0.42;
  float kindAlpha = mix(0.095, 0.048, clamp(uShellKind, 0.0, 1.0));
  float alpha = (contour * kindAlpha + microShear * 0.025) * fade * uStrength * uShellPulse;
  if (alpha <= 0.001) discard;
  gl_FragColor = vec4(color, alpha);
}
`;

function createShellMaterial(kind, config) {
    const material = new THREE.ShaderMaterial({
        vertexShader: REALITY_BEND_SHELL_VERTEX,
        fragmentShader: REALITY_BEND_SHELL_FRAGMENT,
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
            uPrismA: { value: new THREE.Color(config.prismA) },
            uPrismB: { value: new THREE.Color(config.prismB) },
            uClearCore: { value: new THREE.Color(config.clearCore) },
        },
    });
    material.name = `XRRealityBendLocalField_ShellMaterial_${kind}`;
    return material;
}

function normalizeConfig(options = {}) {
    const merged = { ...DEFAULT_CONFIG, ...(options || {}) };
    return {
        ...merged,
        maxSources: Math.max(1, Math.min(8, Math.floor(merged.maxSources ?? DEFAULT_MAX_SOURCES))),
        duration: Math.max(0.12, Number(merged.duration) || DEFAULT_CONFIG.duration),
        maxRadius: Math.max(0.08, Number(merged.maxRadius) || DEFAULT_CONFIG.maxRadius),
        softness: Math.max(0.012, Number(merged.softness) || DEFAULT_CONFIG.softness),
        strength: Math.max(0, Number(merged.strength) || DEFAULT_CONFIG.strength),
        anisotropy: THREE.MathUtils.clamp(Number(merged.anisotropy) || DEFAULT_CONFIG.anisotropy, 0, 1.5),
        prePressure: THREE.MathUtils.clamp(Number(merged.prePressure) || DEFAULT_CONFIG.prePressure, 0, 0.35),
        dimpleRadius: Math.max(0.025, Number(merged.dimpleRadius) || DEFAULT_CONFIG.dimpleRadius),
        dimpleDecay: Math.max(0.1, Number(merged.dimpleDecay) || DEFAULT_CONFIG.dimpleDecay),
        fieldDisplacementMeters: Math.max(0, Number(merged.fieldDisplacementMeters) || DEFAULT_CONFIG.fieldDisplacementMeters),
    };
}

export class XRRealityBendLocalField {
    group = new THREE.Group();
    config;
    disposed = false;
    userEnabled = true;
    runtimeEnabled = true;
    visible = true;
    writeIndex = 0;
    activeCount = 0;
    currentTime = 0;
    sources = [];
    shellGeometry;
    tmpVec = new THREE.Vector3();
    tmpRadial = new THREE.Vector3();
    tmpDir = new THREE.Vector3();
    tmpQuat = new THREE.Quaternion();
    tmpScale = new THREE.Vector3();
    tmpSnapshot = [];
    tmpPressure = { directional: 0, radial: 0, energy: 0, dimple: 0, crest: 0, echo: 0, pre: 0, boundary: 0 };
    tmpFieldSample = {
        displacement: new THREE.Vector3(),
        energy: 0,
        dimple: 0,
        crest: 0,
        echo: 0,
        pre: 0,
        boundary: 0,
        directional: 0,
        radial: 0,
    };
    constructor(options = {}) {
        this.config = normalizeConfig(options);
        this.userEnabled = this.config.enabled !== false;
        this.visible = this.config.visible !== false;
        this.currentTime = nowSeconds();
        this.group.name = 'XRRealityBendLocalField';
        this.group.visible = false;
        this.group.userData.jamosXRRealityBendLocalField = true;
        this.group.userData.jamosXRNoRenderedPixels = false;
        this.shellGeometry = new THREE.SphereGeometry(1, 32, 16);
        for (let i = 0; i < this.config.maxSources; i++) {
            this.sources.push(this.createSourceSlot(i));
        }
        this.reconcileVisibility('constructor');
    }
    createSourceSlot(index) {
        const root = new THREE.Group();
        root.name = `XRRealityBendLocalField_Source_${index}`;
        root.visible = false;
        const dimple = new THREE.Mesh(this.shellGeometry, createShellMaterial(0.0, this.config));
        dimple.name = `XRRealityBendLocalField_Dimple_${index}`;
        const crest = new THREE.Mesh(this.shellGeometry, createShellMaterial(0.45, this.config));
        crest.name = `XRRealityBendLocalField_Crest_${index}`;
        const echo = new THREE.Mesh(this.shellGeometry, createShellMaterial(0.82, this.config));
        echo.name = `XRRealityBendLocalField_Echo_${index}`;
        for (const mesh of [dimple, crest, echo]) {
            mesh.frustumCulled = true;
            mesh.renderOrder = 4740 + index;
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
            origin: new THREE.Vector3(),
            direction: new THREE.Vector3(0, 1, 0),
            startedAt: -Infinity,
            duration: this.config.duration,
            maxRadius: this.config.maxRadius,
            softness: this.config.softness,
            strength: 0,
            anisotropy: this.config.anisotropy,
            phase: 'idle',
            emittedApex: false,
        };
    }
    install(parent) {
        if (this.disposed || !parent)
            return false;
        if (this.group.parent !== parent)
            parent.add(this.group);
        this.reconcileVisibility('install');
        return true;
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
        this.reconcileVisibility(reason);
        return this.visible;
    }
    isEffectivelyEnabled() {
        return !this.disposed && this.userEnabled && this.runtimeEnabled;
    }
    emit(source = {}) {
        if (!this.isEffectivelyEnabled())
            return false;
        const slot = this.sources[this.writeIndex % this.sources.length];
        this.writeIndex = (this.writeIndex + 1) % this.sources.length;
        const origin = source.origin;
        if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y) || !Number.isFinite(origin.z))
            return false;
        slot.origin.copy(origin);
        const direction = source.direction;
        if (direction && Number.isFinite(direction.x) && Number.isFinite(direction.y) && Number.isFinite(direction.z) && direction.lengthSq() > 0.000001)
            slot.direction.copy(direction).normalize();
        else
            slot.direction.set(0, 1, 0);
        slot.startedAt = Number.isFinite(source.startedAt) ? source.startedAt : (Number.isFinite(source.now) ? source.now : nowSeconds());
        slot.duration = Math.max(0.12, Number(source.duration) || this.config.duration);
        slot.maxRadius = Math.max(0.08, Number(source.maxRadius ?? source.radius) || this.config.maxRadius);
        slot.softness = Math.max(0.012, Number(source.softness) || this.config.softness);
        slot.strength = Math.max(0, Number(source.strength) || this.config.strength);
        slot.anisotropy = THREE.MathUtils.clamp(Number(source.anisotropy) || this.config.anisotropy, 0, 1.5);
        slot.phase = String(source.phase || 'skip');
        slot.active = true;
        slot.root.visible = true;
        slot.root.position.copy(slot.origin);
        slot.root.quaternion.setFromUnitVectors(UP, slot.direction);
        slot.root.userData.jamosXRRealityBendLocalFieldSource = {
            phase: slot.phase,
            startedAt: slot.startedAt,
            duration: slot.duration,
        };
        this.activeCount = this.sources.reduce((count, item) => count + (item.active ? 1 : 0), 0);
        this.reconcileVisibility('emit');
        return true;
    }
    clear(reason = 'clear') {
        for (const source of this.sources) {
            source.active = false;
            source.root.visible = false;
            source.strength = 0;
            for (const mesh of [source.dimple, source.crest, source.echo]) {
                mesh.visible = false;
                const uniforms = mesh.material?.uniforms;
                if (uniforms) {
                    uniforms.uStrength.value = 0;
                    uniforms.uShellPulse.value = 0;
                }
            }
        }
        this.activeCount = 0;
        this.reconcileVisibility(reason);
    }
    hasActiveWork() {
        return this.isEffectivelyEnabled() && this.activeCount > 0;
    }
    update(deltaSeconds = 0, absoluteTime = nowSeconds()) {
        if (this.disposed)
            return;
        this.currentTime = Number.isFinite(absoluteTime) ? absoluteTime : nowSeconds();
        if (!this.isEffectivelyEnabled()) {
            this.clear('update-disabled');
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
        const fade = Math.pow(1 - phase, 1.35);
        const radius = THREE.MathUtils.clamp(source.maxRadius * (0.08 + eased * 0.92), 0.02, source.maxRadius);
        const echoRadius = THREE.MathUtils.clamp(radius * 0.68, 0.02, source.maxRadius);
        const dimplePulse = Math.exp(-age * this.config.dimpleDecay) * source.strength;
        const crestPulse = Math.sin(Math.min(1, phase * 1.2) * Math.PI) * fade * source.strength;
        const echoPulse = Math.sin(Math.min(1, Math.max(0, phase - 0.16) / 0.84) * Math.PI) * fade * source.strength * 0.46;
        this.applyShell(source.dimple, source, age, source.duration, this.config.dimpleRadius * (1 + phase * 0.48), dimplePulse);
        this.applyShell(source.crest, source, age, source.duration, radius, crestPulse);
        this.applyShell(source.echo, source, age, source.duration, echoRadius, echoPulse);
    }
    applyShell(mesh, source, age, duration, radius, pulse) {
        const show = pulse > 0.002 && radius > 0.002;
        mesh.visible = show;
        if (!show)
            return;
        const axial = radius * (1 + source.anisotropy);
        mesh.scale.set(radius, axial, radius);
        const uniforms = mesh.material.uniforms;
        uniforms.uAge.value = age;
        uniforms.uDuration.value = duration;
        uniforms.uStrength.value = source.strength;
        uniforms.uShellPulse.value = THREE.MathUtils.clamp(pulse, 0, 1.35);
    }
    resetFieldSample(out) {
        const sample = out ?? this.tmpFieldSample;
        if (!sample.displacement)
            sample.displacement = new THREE.Vector3();
        sample.displacement.set(0, 0, 0);
        sample.energy = 0;
        sample.dimple = 0;
        sample.crest = 0;
        sample.echo = 0;
        sample.pre = 0;
        sample.boundary = 0;
        sample.directional = 0;
        sample.radial = 0;
        return sample;
    }
    sampleDisplacement(localPoint, out, options = {}) {
        out.set(0, 0, 0);
        if (!this.hasActiveWork() || !localPoint)
            return out;
        const maxDisplacement = Math.max(0, Number(options.maxDisplacement ?? this.config.fieldDisplacementMeters) || 0);
        if (maxDisplacement <= 0)
            return out;
        for (const source of this.sources) {
            if (!source.active)
                continue;
            const age = this.currentTime - source.startedAt;
            if (!Number.isFinite(age) || age < 0 || age >= source.duration)
                continue;
            const pressure = this.evaluateSourcePressure(source, localPoint, age, this.tmpDir, this.tmpRadial, this.tmpPressure);
            if ((Math.abs(pressure.directional) + Math.abs(pressure.radial)) <= 0.00001)
                continue;
            out.addScaledVector(this.tmpDir, pressure.directional * maxDisplacement);
            out.addScaledVector(this.tmpRadial, pressure.radial * maxDisplacement);
        }
        return out;
    }
    sampleField(localPoint, out = this.tmpFieldSample, options = {}) {
        const sample = this.resetFieldSample(out);
        if (!this.hasActiveWork() || !localPoint)
            return sample;
        const maxDisplacement = Math.max(0, Number(options.maxDisplacement ?? this.config.fieldDisplacementMeters) || 0);
        for (const source of this.sources) {
            if (!source.active)
                continue;
            const age = this.currentTime - source.startedAt;
            if (!Number.isFinite(age) || age < 0 || age >= source.duration)
                continue;
            const pressure = this.evaluateSourcePressure(source, localPoint, age, this.tmpDir, this.tmpRadial, this.tmpPressure);
            sample.energy = Math.max(sample.energy, pressure.energy);
            sample.dimple = Math.max(sample.dimple, pressure.dimple);
            sample.crest = Math.max(sample.crest, pressure.crest);
            sample.echo = Math.max(sample.echo, pressure.echo);
            sample.pre = Math.max(sample.pre, pressure.pre);
            sample.boundary = Math.max(sample.boundary, pressure.boundary);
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
    evaluateSourcePressure(source, localPoint, age, outDirection, outRadial, outPressure = this.tmpPressure) {
        outPressure.directional = 0;
        outPressure.radial = 0;
        outPressure.energy = 0;
        outPressure.dimple = 0;
        outPressure.crest = 0;
        outPressure.echo = 0;
        outPressure.pre = 0;
        outPressure.boundary = 0;
        const delta = this.tmpVec.subVectors(localPoint, source.origin);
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
        const fade = Math.pow(1 - phase, 1.4) * source.strength;
        const boundary = 1 - smooth01((d - (source.maxRadius - source.softness * 2.0)) / Math.max(0.0001, source.softness * 2.0));
        outPressure.boundary = boundary;
        if (boundary <= 0.0001 || fade <= 0.0001)
            return outPressure;
        const waveRadius = source.maxRadius * (0.08 + smooth01(phase) * 0.92);
        const dimple = gaussian(d, this.config.dimpleRadius) * Math.exp(-age * this.config.dimpleDecay);
        const crest = gaussian(d - waveRadius, source.softness);
        const echo = gaussian(d - waveRadius * 0.68, source.softness * 1.42) * 0.34;
        const pre = gaussian(d - waveRadius * 1.08, source.softness * 1.65) * this.config.prePressure;
        const slopeBias = (crest - (dimple * 0.36) + echo - pre) * fade * boundary;
        const directionalPull = ((pre * -0.32) + (dimple * 0.22) + (crest * 0.18)) * fade * boundary;
        outPressure.directional = directionalPull;
        outPressure.radial = slopeBias;
        outPressure.dimple = dimple * fade * boundary;
        outPressure.crest = crest * fade * boundary;
        outPressure.echo = echo * fade * boundary;
        outPressure.pre = pre * fade * boundary;
        outPressure.energy = Math.abs(slopeBias) + Math.abs(directionalPull) + (outPressure.dimple * 0.32) + (outPressure.crest * 0.82) + (outPressure.echo * 0.42) + (outPressure.pre * 0.18);
        return outPressure;
    }
    getActiveSourcesSnapshot() {
        this.tmpSnapshot.length = 0;
        for (const source of this.sources) {
            if (!source.active)
                continue;
            const age = this.currentTime - source.startedAt;
            if (!Number.isFinite(age) || age < 0 || age >= source.duration)
                continue;
            this.tmpSnapshot.push(Object.freeze({
                id: source.id,
                origin: source.origin,
                direction: source.direction,
                age,
                duration: source.duration,
                maxRadius: source.maxRadius,
                softness: source.softness,
                strength: source.strength,
                anisotropy: source.anisotropy,
                phase: source.phase,
            }));
        }
        return this.tmpSnapshot;
    }
    reconcileVisibility(reason = 'reconcile') {
        const show = this.isEffectivelyEnabled() && this.visible && this.activeCount > 0;
        this.group.visible = show;
        this.group.userData.jamosXRRealityBendLocalFieldState = {
            reason,
            userEnabled: this.userEnabled,
            runtimeEnabled: this.runtimeEnabled,
            visible: this.visible,
            activeCount: this.activeCount,
            disposed: this.disposed,
        };
    }
    getDiagnostics() {
        return {
            userEnabled: this.userEnabled,
            runtimeEnabled: this.runtimeEnabled,
            visible: this.visible,
            activeCount: this.activeCount,
            maxSources: this.sources.length,
            disposed: this.disposed,
        };
    }
    dispose() {
        if (this.disposed)
            return;
        this.clear('dispose');
        this.disposed = true;
        this.group.parent?.remove(this.group);
        for (const source of this.sources) {
            for (const mesh of [source.dimple, source.crest, source.echo]) {
                try { mesh.material?.dispose?.(); } catch { }
            }
        }
        try { this.shellGeometry.dispose(); } catch { }
        this.sources.length = 0;
        this.group.clear();
    }
}
