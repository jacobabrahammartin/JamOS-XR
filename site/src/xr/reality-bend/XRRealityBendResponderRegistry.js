import * as THREE from 'three';

const DEFAULT_RESPONDER_CONFIG = Object.freeze({
    enabled: true,
    runtimeEnabled: true,
    maxResponderDistance: 1.18,
    activationThreshold: 0.006,
    strength: 0.32,
    opacityBias: 0.12,
    scaleBias: 0.018,
    shimmerBias: 0.08,
    restoreSpeed: 1,
});

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function normalizeConfig(config = {}) {
    const merged = { ...DEFAULT_RESPONDER_CONFIG, ...(config || {}) };
    return {
        ...merged,
        maxResponderDistance: Math.max(0.12, Number(merged.maxResponderDistance) || DEFAULT_RESPONDER_CONFIG.maxResponderDistance),
        activationThreshold: THREE.MathUtils.clamp(Number(merged.activationThreshold) || DEFAULT_RESPONDER_CONFIG.activationThreshold, 0, 0.25),
        strength: THREE.MathUtils.clamp(Number(merged.strength) || DEFAULT_RESPONDER_CONFIG.strength, 0, 2),
        opacityBias: THREE.MathUtils.clamp(Number(merged.opacityBias) || DEFAULT_RESPONDER_CONFIG.opacityBias, 0, 1),
        scaleBias: THREE.MathUtils.clamp(Number(merged.scaleBias) || DEFAULT_RESPONDER_CONFIG.scaleBias, 0, 0.12),
        shimmerBias: THREE.MathUtils.clamp(Number(merged.shimmerBias) || DEFAULT_RESPONDER_CONFIG.shimmerBias, 0, 1),
        restoreSpeed: Math.max(0.05, Number(merged.restoreSpeed) || DEFAULT_RESPONDER_CONFIG.restoreSpeed),
    };
}

function isObject3D(object) {
    return !!object && object.isObject3D === true;
}

function isMaterial(value) {
    return !!value && typeof value === 'object' && value.isMaterial === true;
}

function appendMaterialSnapshot(targets, material) {
    if (!isMaterial(material))
        return;
    targets.push({
        material,
        baseOpacity: Number.isFinite(material.opacity) ? material.opacity : 1,
        baseTransparent: material.transparent === true,
        baseEmissiveIntensity: Number.isFinite(material.emissiveIntensity) ? material.emissiveIntensity : null,
        baseColor: material.color?.clone?.() ?? null,
        shimmerColor: new THREE.Color(0xffffff),
    });
}

function collectMaterialSnapshots(object, includeChildren = false) {
    const targets = [];
    const collect = (node) => {
        const material = node?.material;
        if (Array.isArray(material)) {
            for (const entry of material)
                appendMaterialSnapshot(targets, entry);
            return;
        }
        appendMaterialSnapshot(targets, material);
    };
    collect(object);
    if (includeChildren === true && typeof object.traverse === 'function') {
        object.traverse((node) => {
            if (node !== object)
                collect(node);
        });
    }
    return targets;
}

function objectHasMarkerInAncestry(object, marker) {
    let current = object ?? null;
    while (current) {
        if (current.userData?.[marker] === true)
            return true;
        current = current.parent ?? null;
    }
    return false;
}

export class XRRealityBendResponderRegistry {
    responders = [];
    effect = null;
    protectionRegistry = null;
    userEnabled = true;
    runtimeEnabled = true;
    disposed = false;
    tmpWorldPoint = new THREE.Vector3();
    diagnostics = {
        pass: 'PASS69.495-opt-in-responder-registry-environment-surface-reaction',
        lastReason: 'constructor',
        registeredResponders: 0,
        activeResponders: 0,
        restoredResponders: 0,
        skippedProtectedResponders: 0,
    };

    constructor(options = {}) {
        const config = normalizeConfig(options);
        this.effect = options.effect ?? null;
        this.protectionRegistry = options.protectionRegistry ?? null;
        this.userEnabled = config.enabled !== false;
        this.runtimeEnabled = config.runtimeEnabled !== false;
        this.config = config;
    }

    setEffect(effect, reason = 'set-effect') {
        this.effect = effect ?? null;
        this.diagnostics.lastReason = reason;
        return this.effect;
    }

    setProtectionRegistry(registry, reason = 'set-protection-registry') {
        this.protectionRegistry = registry ?? null;
        this.diagnostics.lastReason = reason;
        return this.protectionRegistry;
    }

    setUserEnabled(enabled, reason = 'user-enabled') {
        if (this.disposed)
            return false;
        this.userEnabled = enabled === true;
        if (!this.userEnabled)
            this.clear(`${reason}:disabled`);
        this.diagnostics.lastReason = reason;
        return this.userEnabled;
    }

    setRuntimeEnabled(enabled, reason = 'runtime-enabled') {
        if (this.disposed)
            return false;
        this.runtimeEnabled = enabled === true;
        if (!this.runtimeEnabled)
            this.clear(`${reason}:disabled`);
        this.diagnostics.lastReason = reason;
        return this.runtimeEnabled;
    }

    setTuning(patch = {}, reason = 'tuning') {
        if (this.disposed || !patch || typeof patch !== 'object')
            return this.getTuning();
        this.config = normalizeConfig({ ...this.config, ...patch });
        for (const entry of this.responders) {
            entry.config = normalizeConfig({ ...entry.config, ...patch });
        }
        this.diagnostics.lastReason = reason;
        return this.getTuning();
    }

    getTuning() {
        return {
            maxResponderDistance: this.config.maxResponderDistance,
            activationThreshold: this.config.activationThreshold,
            strength: this.config.strength,
            opacityBias: this.config.opacityBias,
            scaleBias: this.config.scaleBias,
            shimmerBias: this.config.shimmerBias,
            restoreSpeed: this.config.restoreSpeed,
        };
    }

    register(object, config = {}) {
        if (this.disposed || !isObject3D(object))
            return null;
        if (objectHasMarkerInAncestry(object, 'jamosXRRealityBendProtected') && config.allowProtected !== true) {
            this.diagnostics.skippedProtectedResponders += 1;
            this.diagnostics.lastReason = 'register-blocked-protected-object';
            return null;
        }
        const resolved = normalizeConfig({ ...this.config, ...(config || {}) });
        const entry = {
            object,
            config: resolved,
            role: String(config.role || object.userData?.jamosXRRealityBendResponderRole || 'environment-surface'),
            active: false,
            response: 0,
            baseScale: object.scale?.clone?.() ?? new THREE.Vector3(1, 1, 1),
            worldPoint: new THREE.Vector3(),
            sample: {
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
            },
            materialTargets: collectMaterialSnapshots(object, config.includeChildren === true),
        };
        object.userData.jamosXRRealityBendResponder = true;
        object.userData.jamosXRRealityBendResponderRole = entry.role;
        object.userData.jamosXRRealityBendEnvironmentAllow = config.environmentAllow !== false;
        object.userData.jamosXRRealityBendAllow = config.environmentAllow !== false;
        if (config.disableRaycast !== false && typeof object.raycast === 'function')
            object.raycast = () => {};
        this.responders.push(entry);
        this.diagnostics.registeredResponders = this.responders.length;
        this.diagnostics.lastReason = String(config.reason || 'register');
        return entry;
    }

    unregister(object) {
        const index = this.responders.findIndex((entry) => entry.object === object);
        if (index < 0)
            return false;
        this.restoreEntry(this.responders[index]);
        this.responders.splice(index, 1);
        this.diagnostics.registeredResponders = this.responders.length;
        this.diagnostics.lastReason = 'unregister';
        return true;
    }

    canUpdate(effect = this.effect) {
        return !this.disposed && this.userEnabled && this.runtimeEnabled && !!effect;
    }

    hasActiveWork() {
        return this.responders.some((entry) => entry.active || entry.response > 0.0001);
    }

    update(absoluteTime, effect = this.effect) {
        if (!this.canUpdate(effect)) {
            this.clear('update-disabled');
            return false;
        }
        const effectActive = effect?.hasActiveWork?.() === true;
        let active = 0;
        for (const entry of this.responders) {
            if (!entry?.object) {
                continue;
            }
            if (!effectActive) {
                if (entry.active || entry.response > 0.0001)
                    this.restoreEntry(entry);
                continue;
            }
            if (this.shouldSkipResponder(entry)) {
                if (entry.active || entry.response > 0.0001)
                    this.restoreEntry(entry);
                continue;
            }
            entry.object.getWorldPosition(entry.worldPoint);
            const sample = effect.sampleFieldAt?.(entry.worldPoint, entry.sample, { maxDisplacement: 0 });
            const raw = sample
                ? Math.max(sample.energy * 0.42, sample.dimple * 0.48, sample.crest * 0.92, sample.echo * 0.36, sample.reseal * 0.52)
                : 0;
            const amount = clamp01((raw - entry.config.activationThreshold) * entry.config.strength * 2.5);
            if (amount <= 0.0001) {
                if (entry.active || entry.response > 0.0001)
                    this.restoreEntry(entry);
                continue;
            }
            entry.response = amount;
            entry.active = true;
            this.applyEntryResponse(entry, amount, sample);
            active += 1;
        }
        this.diagnostics.activeResponders = active;
        this.diagnostics.lastReason = effectActive ? 'update-active-field' : 'update-field-sleeping';
        return active > 0;
    }

    shouldSkipResponder(entry) {
        const object = entry?.object;
        if (!object)
            return true;
        if (objectHasMarkerInAncestry(object, 'jamosXRRealityBendProtected') && object.userData?.jamosXRRealityBendResponderAllowProtected !== true) {
            this.diagnostics.skippedProtectedResponders += 1;
            return true;
        }
        if (this.protectionRegistry?.isProtectedObject?.(object) === true && object.userData?.jamosXRRealityBendResponderAllowProtected !== true) {
            this.diagnostics.skippedProtectedResponders += 1;
            return true;
        }
        return false;
    }

    applyEntryResponse(entry, amount, sample) {
        const scaleAmount = entry.config.scaleBias * amount;
        entry.object.scale.set(
            entry.baseScale.x * (1 + scaleAmount),
            entry.baseScale.y * (1 + scaleAmount * 0.62),
            entry.baseScale.z * (1 + scaleAmount),
        );
        entry.object.userData.jamosXRRealityBendResponderAmount = amount;
        entry.object.userData.jamosXRRealityBendResponderPhase = this.resolvePhase(sample);
        for (const target of entry.materialTargets) {
            const material = target.material;
            if (!material)
                continue;
            const nextOpacity = THREE.MathUtils.clamp(target.baseOpacity + entry.config.opacityBias * amount, 0, 1);
            material.transparent = target.baseTransparent || nextOpacity < 0.999;
            material.opacity = nextOpacity;
            if (target.baseEmissiveIntensity != null)
                material.emissiveIntensity = target.baseEmissiveIntensity + entry.config.shimmerBias * amount;
            if (target.baseColor && material.color?.lerpColors) {
                material.color.lerpColors(target.baseColor, target.shimmerColor, entry.config.shimmerBias * amount * 0.18);
            }
        }
    }

    resolvePhase(sample) {
        if (!sample)
            return 'idle';
        if (sample.dimple >= sample.crest && sample.dimple >= sample.echo && sample.dimple >= sample.reseal)
            return 'dimple';
        if (sample.crest >= sample.echo && sample.crest >= sample.reseal)
            return 'crest';
        if (sample.reseal >= sample.echo)
            return 'reseal';
        return 'echo';
    }

    restoreEntry(entry) {
        if (!entry?.object)
            return;
        entry.object.scale.copy(entry.baseScale);
        entry.object.userData.jamosXRRealityBendResponderAmount = 0;
        entry.object.userData.jamosXRRealityBendResponderPhase = 'idle';
        for (const target of entry.materialTargets) {
            const material = target.material;
            if (!material)
                continue;
            material.opacity = target.baseOpacity;
            material.transparent = target.baseTransparent;
            if (target.baseEmissiveIntensity != null)
                material.emissiveIntensity = target.baseEmissiveIntensity;
            if (target.baseColor && material.color?.copy)
                material.color.copy(target.baseColor);
        }
        entry.response = 0;
        entry.active = false;
        this.diagnostics.restoredResponders += 1;
    }

    clear(reason = 'clear') {
        for (const entry of this.responders)
            this.restoreEntry(entry);
        this.diagnostics.activeResponders = 0;
        this.diagnostics.lastReason = reason;
    }

    getDiagnostics() {
        return {
            pass: this.diagnostics.pass,
            userEnabled: this.userEnabled,
            runtimeEnabled: this.runtimeEnabled,
            disposed: this.disposed,
            registeredResponders: this.responders.length,
            activeResponders: this.diagnostics.activeResponders,
            restoredResponders: this.diagnostics.restoredResponders,
            skippedProtectedResponders: this.diagnostics.skippedProtectedResponders,
            lastReason: this.diagnostics.lastReason,
            tuning: this.getTuning(),
        };
    }

    dispose() {
        if (this.disposed)
            return;
        this.clear('dispose');
        this.responders.length = 0;
        this.effect = null;
        this.protectionRegistry = null;
        this.disposed = true;
    }
}
