import * as THREE from 'three';

const DEFAULTS = Object.freeze({
    curvedDuration: 0.94,
    flatDuration: 0.56,
    apexImpactAt: 0.72,
    orbLift: 0.205,
    curvedMaxRadius: 0.98,
    flatMaxRadius: 0.42,
    curvedSoftness: 0.102,
    flatSoftness: 0.078,
    curvedStrength: 0.92,
    flatStrength: 0.36,
    curvedAnisotropy: 0.58,
    flatAnisotropy: 0.24,
    apexImpactDuration: 0.66,
    apexImpactRadius: 0.56,
    apexImpactSoftness: 0.074,
    apexImpactStrength: 0.62,
    apexImpactAnisotropy: 0.18,
});

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function smooth01(value) {
    const t = clamp01(value);
    return t * t * (3 - (2 * t));
}

function easeOutCubic(value) {
    const t = clamp01(value);
    return 1 - Math.pow(1 - t, 3);
}

function gaussianWindow(value, center, width) {
    const safeWidth = Math.max(0.0001, Math.abs(width));
    const x = (value - center) / safeWidth;
    return Math.exp(-(x * x));
}

function nowSeconds() {
    try { return performance.now() * 0.001; }
    catch { return Date.now() * 0.001; }
}

function normalizeOptions(options = {}) {
    const merged = { ...DEFAULTS, ...(options || {}) };
    return {
        ...merged,
        curvedDuration: Math.max(0.28, Number(merged.curvedDuration) || DEFAULTS.curvedDuration),
        flatDuration: Math.max(0.18, Number(merged.flatDuration) || DEFAULTS.flatDuration),
        apexImpactAt: THREE.MathUtils.clamp(Number(merged.apexImpactAt) || DEFAULTS.apexImpactAt, 0.36, 0.92),
        orbLift: Math.max(0, Number(merged.orbLift) || DEFAULTS.orbLift),
        curvedMaxRadius: Math.max(0.12, Number(merged.curvedMaxRadius) || DEFAULTS.curvedMaxRadius),
        flatMaxRadius: Math.max(0.08, Number(merged.flatMaxRadius) || DEFAULTS.flatMaxRadius),
        curvedSoftness: Math.max(0.02, Number(merged.curvedSoftness) || DEFAULTS.curvedSoftness),
        flatSoftness: Math.max(0.02, Number(merged.flatSoftness) || DEFAULTS.flatSoftness),
        curvedStrength: Math.max(0, Number(merged.curvedStrength) || DEFAULTS.curvedStrength),
        flatStrength: Math.max(0, Number(merged.flatStrength) || DEFAULTS.flatStrength),
        curvedAnisotropy: THREE.MathUtils.clamp(Number(merged.curvedAnisotropy) || DEFAULTS.curvedAnisotropy, 0, 1.5),
        flatAnisotropy: THREE.MathUtils.clamp(Number(merged.flatAnisotropy) || DEFAULTS.flatAnisotropy, 0, 1.5),
        apexImpactDuration: Math.max(0.16, Number(merged.apexImpactDuration) || DEFAULTS.apexImpactDuration),
        apexImpactRadius: Math.max(0.08, Number(merged.apexImpactRadius) || DEFAULTS.apexImpactRadius),
        apexImpactSoftness: Math.max(0.02, Number(merged.apexImpactSoftness) || DEFAULTS.apexImpactSoftness),
        apexImpactStrength: Math.max(0, Number(merged.apexImpactStrength) || DEFAULTS.apexImpactStrength),
        apexImpactAnisotropy: THREE.MathUtils.clamp(Number(merged.apexImpactAnisotropy) || DEFAULTS.apexImpactAnisotropy, 0, 1.5),
    };
}

export class XRAboutArcOrbRippleTransition {
    options;
    field;
    orbRoot;
    active = false;
    mode = 'idle';
    stage = 'idle';
    startedAt = 0;
    completedAt = 0;
    duration = 0;
    progress = 0;
    apexImpactEmitted = false;
    from = new THREE.Vector3();
    to = new THREE.Vector3();
    direction = new THREE.Vector3(0, 1, 0);
    tmp = new THREE.Vector3();
    tmpLift = new THREE.Vector3(0, 1, 0);

    constructor(options = {}) {
        this.options = normalizeOptions(options);
        this.field = options.field ?? null;
        this.orbRoot = options.orbRoot ?? null;
    }

    configure(patch = {}, reason = 'configure') {
        if (!patch || typeof patch !== 'object')
            return this.options;
        const next = normalizeOptions({ ...this.options, ...patch });
        this.options = next;
        this.markOrbPresentationOnly(`configured:${reason}`);
        return this.options;
    }

    beginCurvedSkip({ from, to, now = nowSeconds(), reason = 'curved-skip' } = {}) {
        if (!from || !to || !this.orbRoot)
            return false;
        this.mode = 'curved-skip';
        this.stage = 'pre_pull';
        this.startedAt = now;
        this.completedAt = 0;
        this.duration = this.options.curvedDuration;
        this.progress = 0;
        this.apexImpactEmitted = false;
        this.from.copy(from);
        this.to.copy(to);
        this.resolveDirection();
        this.active = true;
        this.orbRoot.visible = true;
        this.orbRoot.position.copy(this.from);
        this.orbRoot.scale.setScalar(1);
        this.markOrbPresentationOnly(`curved-skip-begin:${reason}`);
        this.field?.emit?.({
            origin: this.from,
            direction: this.direction,
            startedAt: now,
            duration: this.duration,
            maxRadius: this.options.curvedMaxRadius,
            softness: this.options.curvedSoftness,
            strength: this.options.curvedStrength,
            anisotropy: this.options.curvedAnisotropy,
            phase: `arc-orb:${reason}:pre_pull-dimple-flight_crest`,
        });
        return true;
    }

    beginFlatReturn({ from, to, now = nowSeconds(), reason = 'flat-return' } = {}) {
        if (!from || !to || !this.orbRoot)
            return false;
        this.mode = 'flat-return';
        this.stage = 'flat_linear_return';
        this.startedAt = now;
        this.completedAt = 0;
        this.duration = this.options.flatDuration;
        this.progress = 0;
        this.apexImpactEmitted = true;
        this.from.copy(from);
        this.to.copy(to);
        this.resolveDirection();
        this.active = true;
        this.orbRoot.visible = true;
        this.orbRoot.position.copy(this.from);
        this.orbRoot.scale.setScalar(1);
        this.markOrbPresentationOnly(`flat-return-begin:${reason}`);
        this.field?.emit?.({
            origin: this.from,
            direction: this.direction,
            startedAt: now,
            duration: this.duration,
            maxRadius: this.options.flatMaxRadius,
            softness: this.options.flatSoftness,
            strength: this.options.flatStrength,
            anisotropy: this.options.flatAnisotropy,
            phase: `arc-orb:${reason}:linear_reseal`,
        });
        return true;
    }

    resolveDirection() {
        this.direction.subVectors(this.to, this.from);
        if (this.direction.lengthSq() <= 0.000001)
            this.direction.set(0, 1, 0);
        else
            this.direction.normalize();
        return this.direction;
    }

    cancel(reason = 'cancel') {
        if (!this.active && this.mode === 'idle')
            return false;
        this.active = false;
        this.mode = 'idle';
        this.stage = 'idle';
        this.progress = 0;
        this.apexImpactEmitted = false;
        this.field?.clear?.(`arc-orb-transition:${reason}`);
        this.markOrbPresentationOnly(`cancel:${reason}`);
        return true;
    }

    isActive() { return this.active; }
    isResealing() { return this.stage === 'reseal' || this.stage === 'reseal_lock'; }

    update(now = nowSeconds()) {
        if (!this.active || !this.orbRoot)
            return false;
        const age = now - this.startedAt;
        const raw = clamp01(age / Math.max(0.0001, this.duration));
        this.progress = raw;
        if (this.mode === 'curved-skip')
            this.updateCurvedSkip(raw, now);
        else
            this.updateFlatReturn(raw);
        if (raw >= 1) {
            this.active = false;
            this.completedAt = now;
            this.stage = 'reseal_lock';
            this.mode = 'idle';
            this.orbRoot.position.copy(this.to);
            this.orbRoot.scale.setScalar(1);
            this.markOrbPresentationOnly('transition-complete-awaiting-reseal');
            return true;
        }
        return false;
    }

    updateCurvedSkip(raw, now) {
        const travel = smooth01(raw);
        this.stage = this.resolveCurvedStage(raw);
        this.tmp.lerpVectors(this.from, this.to, travel);
        const liftWindow = Math.sin(Math.PI * travel);
        const arcLift = liftWindow * this.options.orbLift;
        this.tmp.addScaledVector(this.tmpLift, arcLift);
        this.orbRoot.position.copy(this.tmp);
        const pre = gaussianWindow(raw, 0.14, 0.12);
        const dimple = gaussianWindow(raw, 0.28, 0.14);
        const flight = Math.sin(Math.min(1, raw / Math.max(0.0001, this.options.apexImpactAt)) * Math.PI);
        const apex = gaussianWindow(raw, this.options.apexImpactAt, 0.12);
        const pulse = 1 + (pre * 0.018) + (dimple * 0.052) + (flight * 0.026) + (apex * 0.072);
        this.orbRoot.scale.setScalar(pulse);
        this.markOrbPresentationOnly(`curved:${this.stage}`);
        if (!this.apexImpactEmitted && raw >= this.options.apexImpactAt) {
            this.apexImpactEmitted = true;
            this.field?.emit?.({
                origin: this.to,
                direction: this.direction,
                startedAt: now,
                duration: this.options.apexImpactDuration,
                maxRadius: this.options.apexImpactRadius,
                softness: this.options.apexImpactSoftness,
                strength: this.options.apexImpactStrength,
                anisotropy: this.options.apexImpactAnisotropy,
                phase: 'arc-orb:apex_impact-echo-reseal',
            });
        }
    }

    updateFlatReturn(raw) {
        const travel = easeOutCubic(raw);
        this.stage = raw < 0.42 ? 'flat_linear_return' : (raw < 0.82 ? 'flat_calm_reseal' : 'reseal');
        this.orbRoot.position.lerpVectors(this.from, this.to, travel);
        const settle = 1 + ((1 - raw) * 0.038);
        this.orbRoot.scale.setScalar(settle);
        this.markOrbPresentationOnly(`flat:${this.stage}`);
    }

    resolveCurvedStage(raw) {
        if (raw < 0.18)
            return 'pre_pull';
        if (raw < 0.36)
            return 'dimple';
        if (raw < this.options.apexImpactAt)
            return 'flight_crest';
        if (raw < 0.88)
            return 'apex_impact';
        return 'reseal';
    }

    markOrbPresentationOnly(reason = 'presentation-only') {
        if (!this.orbRoot)
            return;
        const data = this.orbRoot.userData ??= {};
        data.jamosXRAboutArcOrbRole = `write-head-${reason}-presentation-only`;
        data.jamosXRInputActive = false;
        data.jamosXRInteractionBlocked = true;
        data.jamosXRRealitySkipStage = this.stage;
        data.jamosXRRealitySkipMode = this.mode;
        data.jamosXRRealitySkipProgress = this.progress;
    }

    getDiagnostics() {
        return {
            active: this.active,
            mode: this.mode,
            stage: this.stage,
            progress: this.progress,
            startedAt: this.startedAt,
            completedAt: this.completedAt,
            duration: this.duration,
            apexImpactEmitted: this.apexImpactEmitted,
            options: {
                curvedDuration: this.options.curvedDuration,
                flatDuration: this.options.flatDuration,
                apexImpactAt: this.options.apexImpactAt,
                orbLift: this.options.orbLift,
                curvedMaxRadius: this.options.curvedMaxRadius,
                flatMaxRadius: this.options.flatMaxRadius,
            },
        };
    }
}
