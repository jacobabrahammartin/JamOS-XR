import * as THREE from 'three';

function nowSeconds() {
    try { return performance.now() * 0.001; }
    catch { return Date.now() * 0.001; }
}

function normalizeOptions(options = {}) {
    return {
        effect: options.effect ?? null,
        protectionRegistry: options.protectionRegistry ?? null,
        getControllerPointers: typeof options.getControllerPointers === 'function' ? options.getControllerPointers : (() => []),
        getNativeCursorState: typeof options.getNativeCursorState === 'function' ? options.getNativeCursorState : (() => null),
        getNowSeconds: typeof options.getNowSeconds === 'function' ? options.getNowSeconds : nowSeconds,
        fallbackDistanceMeters: Math.max(0.35, Number(options.fallbackDistanceMeters) || 2.45),
        radius: Math.max(0.16, Number(options.radius) || 0.82),
        duration: Math.max(0.24, Number(options.duration) || 1.18),
        strength: Math.max(0, Number(options.strength) || 0.9),
        softness: Math.max(0.018, Number(options.softness) || 0.112),
        anisotropy: THREE.MathUtils.clamp(Number(options.anisotropy) || 0.42, 0, 1.25),
        minEmitIntervalSeconds: Math.max(0, Number(options.minEmitIntervalSeconds) || 0.18),
    };
}

function finiteVector3(value) {
    return !!value
        && Number.isFinite(value.x)
        && Number.isFinite(value.y)
        && Number.isFinite(value.z);
}

export class XRControllerRealityBendEmitter {
    options;
    userEnabled = true;
    runtimeEnabled = true;
    inputSourceActive = true;
    disposed = false;
    lastEmitByPointerId = new Map();
    tmpOrigin = new THREE.Vector3();
    tmpDirection = new THREE.Vector3(0, 0, -1);
    tmpCursorPoint = new THREE.Vector3();
    diagnostics = {
        pass: 'PASS69.495-opt-in-responder-registry-environment-surface-reaction',
        lastReason: 'constructor',
        lastEmitAt: 0,
        emitCount: 0,
        blockCount: 0,
        lastBlockedReason: '',
        lastPointerId: '',
        lastOriginMode: '',
        handsIgnored: true,
        gazeIgnored: true,
    };

    constructor(options = {}) {
        this.options = normalizeOptions(options);
    }

    setUserEnabled(enabled, reason = 'user-enabled') {
        if (this.disposed)
            return false;
        this.userEnabled = enabled === true;
        this.diagnostics.lastReason = reason;
        return this.userEnabled;
    }

    setRuntimeEnabled(enabled, reason = 'runtime-enabled') {
        if (this.disposed)
            return false;
        this.runtimeEnabled = enabled === true;
        this.diagnostics.lastReason = reason;
        if (!this.runtimeEnabled)
            this.lastEmitByPointerId.clear();
        return this.runtimeEnabled;
    }

    setInputSourceActive(active, reason = 'input-source-active') {
        if (this.disposed)
            return false;
        this.inputSourceActive = active === true;
        this.diagnostics.lastReason = reason;
        if (!this.inputSourceActive)
            this.lastEmitByPointerId.clear();
        return this.inputSourceActive;
    }

    setTuning(patch = {}, reason = 'tuning') {
        if (this.disposed || !patch || typeof patch !== 'object')
            return this.getTuning();
        this.options = normalizeOptions({ ...this.options, ...patch });
        this.diagnostics.lastReason = reason;
        return this.getTuning();
    }

    getTuning() {
        return {
            fallbackDistanceMeters: this.options.fallbackDistanceMeters,
            radius: this.options.radius,
            duration: this.options.duration,
            strength: this.options.strength,
            softness: this.options.softness,
            anisotropy: this.options.anisotropy,
            minEmitIntervalSeconds: this.options.minEmitIntervalSeconds,
        };
    }

    canEmit() {
        return !this.disposed
            && this.userEnabled
            && this.runtimeEnabled
            && this.inputSourceActive
            && !!this.options.effect;
    }

    update(now = this.options.getNowSeconds(), context = {}) {
        if (!this.canEmit())
            return false;
        const pointers = this.options.getControllerPointers?.() ?? [];
        let emitted = false;
        for (const pointer of pointers) {
            if (!pointer)
                continue;
            if (pointer.kind !== 'controller') {
                this.block(pointer, 'non-controller-source');
                continue;
            }
            if (!pointer.connected || pointer.group?.visible === false)
                continue;
            if (pointer.selectJustPressed !== true)
                continue;
            const pointerId = String(pointer.id ?? pointer.index ?? 'controller');
            const lastEmitAt = this.lastEmitByPointerId.get(pointerId) ?? -Infinity;
            if (now - lastEmitAt < this.options.minEmitIntervalSeconds) {
                this.block(pointer, 'min-emit-interval');
                continue;
            }
            const gate = this.options.protectionRegistry?.evaluatePointerTarget?.(pointer, context)
                ?? { protected: this.options.protectionRegistry?.isProtectedPointerTarget?.(pointer, context) === true, reason: 'legacy-protection' };
            if (gate.protected) {
                this.block(pointer, gate.reason ?? 'protected-target');
                continue;
            }
            const event = this.resolveRippleEvent(pointer, now, context);
            if (!event) {
                this.block(pointer, 'unresolved-origin');
                continue;
            }
            if (this.options.effect.emit?.(event)) {
                emitted = true;
                this.lastEmitByPointerId.set(pointerId, now);
                this.diagnostics.emitCount += 1;
                this.diagnostics.lastEmitAt = now;
                this.diagnostics.lastPointerId = pointerId;
                this.diagnostics.lastBlockedReason = '';
            }
        }
        return emitted;
    }

    block(pointer, reason) {
        this.diagnostics.blockCount += 1;
        this.diagnostics.lastBlockedReason = String(reason || 'blocked');
        this.diagnostics.lastPointerId = String(pointer?.id ?? pointer?.index ?? '');
    }

    resolveRippleEvent(pointer, now, context = {}) {
        const ray = pointer?.raycaster?.ray;
        if (!ray?.origin || !ray?.direction)
            return null;
        this.tmpDirection.copy(ray.direction);
        if (this.tmpDirection.lengthSq() <= 0.000001)
            return null;
        this.tmpDirection.normalize();
        const originMode = this.resolveOrigin(pointer, context);
        if (!originMode)
            return null;
        const startedAt = Number.isFinite(now) ? now : this.options.getNowSeconds();
        return {
            origin: this.tmpOrigin,
            direction: this.tmpDirection,
            startedAt,
            duration: this.options.duration,
            radius: this.options.radius,
            maxRadius: this.options.radius,
            softness: this.options.softness,
            strength: this.options.strength,
            anisotropy: this.options.anisotropy,
            sourceKind: 'controller-cursor',
            sourceId: String(pointer.id ?? pointer.index ?? 'controller'),
            handedness: pointer.handedness === 'left' || pointer.handedness === 'right' ? pointer.handedness : 'none',
            visualProfile: 'clear-virtual-matter-depth-calibrated-opt-in-responder-ready',
            reason: originMode,
            phase: `controller-cursor:${originMode}:pre_pull-dimple-flight_crest-echo-reseal-depth-calibrated-responder-aware`,
        };
    }

    resolveOrigin(pointer, context = {}) {
        const cursorState = context.nativeCursorState ?? this.options.getNativeCursorState?.() ?? null;
        const pointerId = String(pointer?.id ?? pointer?.index ?? 'controller');
        if (cursorState && finiteVector3(cursorState.point)) {
            const sourceId = String(cursorState.sourceId ?? pointerId);
            const handedness = String(cursorState.handedness ?? pointer.handedness ?? 'none');
            const sameSource = sourceId === pointerId || handedness === String(pointer.handedness ?? 'none');
            if (sameSource && cursorState.hasHit === false) {
                this.tmpOrigin.copy(cursorState.point);
                this.diagnostics.lastOriginMode = 'native-cursor-empty-space-point';
                return 'native-cursor-empty-space-point';
            }
            if (sameSource && cursorState.hasHit === true && this.options.protectionRegistry?.isAllowedObject?.(cursorState.target) === true) {
                this.tmpOrigin.copy(cursorState.point);
                this.diagnostics.lastOriginMode = 'native-cursor-allowed-environment-hit-point';
                return 'native-cursor-allowed-environment-hit-point';
            }
        }
        const ray = pointer?.raycaster?.ray;
        if (!ray?.origin || !ray?.direction)
            return '';
        this.tmpOrigin.copy(ray.origin).addScaledVector(this.tmpDirection, this.options.fallbackDistanceMeters);
        this.diagnostics.lastOriginMode = 'controller-ray-fallback-distance';
        return 'controller-ray-fallback-distance';
    }

    getDiagnostics() {
        return {
            userEnabled: this.userEnabled,
            runtimeEnabled: this.runtimeEnabled,
            inputSourceActive: this.inputSourceActive,
            disposed: this.disposed,
            tuning: this.getTuning(),
            ...this.diagnostics,
        };
    }

    dispose() {
        this.disposed = true;
        this.lastEmitByPointerId.clear();
        this.options.effect = null;
        this.options.protectionRegistry = null;
    }
}
