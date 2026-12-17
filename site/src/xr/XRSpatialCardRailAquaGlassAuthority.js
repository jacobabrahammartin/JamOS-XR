import * as THREE from 'three';
import { getXRPresentationMode, onXRPresentationModeChange } from '../XRModeHooks.js';
import { sharedXRAccessibilitySessionAuthority } from './XRAccessibilitySessionAuthority.js';
import { XRFiniteEventKeyframeScheduler } from './transitions/XRFiniteEventKeyframeScheduler.js';

const AQUA_STATE = Object.freeze({
    DORMANT: 'dormant',
    CLEAR: 'clear',
    BLURRING_IN: 'blurring-in',
    FROSTED: 'frosted',
    BLURRING_OUT: 'blurring-out',
});

const PRESENTATION_INPUT = Object.freeze({
    DORMANT: 'dormant',
    PRESENTED: 'presented',
});

const MODE_KIND_BY_PRESENTATION_MODE = Object.freeze({
    'xr-ar': 'xr-ar',
    'xr-vr': 'xr-vr',
    web: 'outside-xr',
    'xr-browser-web': 'outside-xr',
});

const ACCESSIBILITY_KINDS = Object.freeze([
    'outside-session',
    'inactive',
    'active',
]);

const TARGET_STATE_BY_INPUT = Object.freeze({
    dormant: Object.freeze({
        'outside-xr': Object.freeze({ 'outside-session': AQUA_STATE.DORMANT, inactive: AQUA_STATE.DORMANT, active: AQUA_STATE.DORMANT }),
        'xr-ar': Object.freeze({ 'outside-session': AQUA_STATE.DORMANT, inactive: AQUA_STATE.DORMANT, active: AQUA_STATE.DORMANT }),
        'xr-vr': Object.freeze({ 'outside-session': AQUA_STATE.DORMANT, inactive: AQUA_STATE.DORMANT, active: AQUA_STATE.DORMANT }),
    }),
    presented: Object.freeze({
        'outside-xr': Object.freeze({ 'outside-session': AQUA_STATE.DORMANT, inactive: AQUA_STATE.DORMANT, active: AQUA_STATE.DORMANT }),
        'xr-ar': Object.freeze({ 'outside-session': AQUA_STATE.FROSTED, inactive: AQUA_STATE.FROSTED, active: AQUA_STATE.FROSTED }),
        'xr-vr': Object.freeze({ 'outside-session': AQUA_STATE.CLEAR, inactive: AQUA_STATE.CLEAR, active: AQUA_STATE.FROSTED }),
    }),
});

const TARGET_MIX = Object.freeze({
    [AQUA_STATE.DORMANT]: 0,
    [AQUA_STATE.CLEAR]: 0,
    [AQUA_STATE.FROSTED]: 1,
});

const TRANSIENT_STATE_BY_TARGET = Object.freeze({
    [AQUA_STATE.CLEAR]: AQUA_STATE.BLURRING_OUT,
    [AQUA_STATE.FROSTED]: AQUA_STATE.BLURRING_IN,
});

const TARGET_COMMAND_BY_STATE = Object.freeze({
    [AQUA_STATE.DORMANT]: 'settle-dormant',
    [AQUA_STATE.CLEAR]: 'transition-clear',
    [AQUA_STATE.FROSTED]: 'transition-frosted',
});

const TRANSITION_DURATION_MS = 210;
const TRANSITION_KEYFRAME_COUNT = 13;
const EPSILON = 1e-5;
const AQUA_PROGRAM_KEY = 'jamos-xr-spatial-card-rail-aqua-glass-v1';

const CLEAR_PROFILE = Object.freeze({
    diffusion: 0,
    milkOpacity: 0,
    brightness: 1,
    saturation: 1,
    sheen: 0,
    noise: 0,
});

const FROSTED_PROFILE = Object.freeze({
    diffusion: 0.72,
    milkOpacity: 0.48,
    brightness: 1.085,
    saturation: 0.69,
    sheen: 0.21,
    noise: 0.014,
});

const CLEAR_TINT = new THREE.Color(0xffffff);
const FROSTED_TINT = new THREE.Color(0xd9edf4);

function clamp01(value) {
    return THREE.MathUtils.clamp(Number.isFinite(value) ? value : 0, 0, 1);
}

function smoothstep01(value) {
    const x = clamp01(value);
    return x * x * (3 - 2 * x);
}

function resolveModeKind(mode) {
    return MODE_KIND_BY_PRESENTATION_MODE[String(mode ?? '')] ?? 'outside-xr';
}

function resolveAccessibilityKind(state) {
    const kind = String(state?.kind ?? 'outside-session');
    return ACCESSIBILITY_KINDS.includes(kind) ? kind : 'outside-session';
}

function resolveTargetState(input) {
    return TARGET_STATE_BY_INPUT[input.presentation]?.[input.mode]?.[input.accessibility] ?? AQUA_STATE.DORMANT;
}

function resolveLocalYRange(mesh) {
    try {
        const geometry = mesh?.geometry;
        if (!geometry)
            return Object.freeze({ min: -0.5, invRange: 1 });
        if (!geometry.boundingBox)
            geometry.computeBoundingBox?.();
        const min = Number(geometry.boundingBox?.min?.y);
        const max = Number(geometry.boundingBox?.max?.y);
        const range = max - min;
        if (Number.isFinite(min) && Number.isFinite(range) && range > 1e-6)
            return Object.freeze({ min, invRange: 1 / range });
    }
    catch { }
    return Object.freeze({ min: -0.5, invRange: 1 });
}

function augmentSpatialPlateMaterial(material, sharedUniforms, localYRange) {
    if (!material?.isMeshBasicMaterial)
        return Object.freeze({ kind: 'unsupported-material', materialType: String(material?.type ?? 'unknown') });
    material.userData = material.userData ?? {};
    if (material.userData.jamosXRSpatialAquaGlassProgram === AQUA_PROGRAM_KEY)
        return Object.freeze({ kind: 'already-augmented' });

    const previousOnBeforeCompile = typeof material.onBeforeCompile === 'function'
        ? material.onBeforeCompile.bind(material)
        : null;
    const previousProgramCacheKey = typeof material.customProgramCacheKey === 'function'
        ? material.customProgramCacheKey.bind(material)
        : () => '';

    const localYMinUniform = { value: localYRange.min };
    const localYInvRangeUniform = { value: localYRange.invRange };

    material.onBeforeCompile = (shader, renderer) => {
        try {
            previousOnBeforeCompile?.(shader, renderer);
        }
        catch { }
        try {
            const vertexMain = 'void main() {';
            const fragmentDiffuseUniform = 'uniform vec3 diffuse;';
            const fragmentMain = 'void main() {';
            const fragmentColor = '#include <color_fragment>';
            if (!shader.vertexShader.includes(vertexMain)
                || !shader.fragmentShader.includes(fragmentDiffuseUniform)
                || !shader.fragmentShader.includes(fragmentMain)
                || !shader.fragmentShader.includes(fragmentColor)) {
                material.userData.jamosXRSpatialAquaGlassCompileStatus = 'fallback-original-shader-markers-unavailable';
                return;
            }

            shader.uniforms.uJamosSpatialAquaMix = sharedUniforms.aquaMix;
            shader.uniforms.uJamosSpatialAquaDiffusion = sharedUniforms.diffusion;
            shader.uniforms.uJamosSpatialAquaMilkOpacity = sharedUniforms.milkOpacity;
            shader.uniforms.uJamosSpatialAquaBrightness = sharedUniforms.brightness;
            shader.uniforms.uJamosSpatialAquaSaturation = sharedUniforms.saturation;
            shader.uniforms.uJamosSpatialAquaSheen = sharedUniforms.sheen;
            shader.uniforms.uJamosSpatialAquaNoise = sharedUniforms.noise;
            shader.uniforms.uJamosSpatialAquaTint = sharedUniforms.tint;
            shader.uniforms.uJamosSpatialAquaLocalYMin = localYMinUniform;
            shader.uniforms.uJamosSpatialAquaLocalYInvRange = localYInvRangeUniform;

            shader.vertexShader = shader.vertexShader.replace(
                vertexMain,
                `varying vec3 vJamosSpatialAquaLocalPosition;\n${vertexMain}\n    vJamosSpatialAquaLocalPosition = position;`,
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                fragmentDiffuseUniform,
                `${fragmentDiffuseUniform}\nvarying vec3 vJamosSpatialAquaLocalPosition;\nuniform float uJamosSpatialAquaMix;\nuniform float uJamosSpatialAquaDiffusion;\nuniform float uJamosSpatialAquaMilkOpacity;\nuniform float uJamosSpatialAquaBrightness;\nuniform float uJamosSpatialAquaSaturation;\nuniform float uJamosSpatialAquaSheen;\nuniform float uJamosSpatialAquaNoise;\nuniform vec3 uJamosSpatialAquaTint;\nuniform float uJamosSpatialAquaLocalYMin;\nuniform float uJamosSpatialAquaLocalYInvRange;`,
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                fragmentMain,
                `float jamosSpatialAquaHash(vec2 p) {\n    vec3 p3 = fract(vec3(p.xyx) * 0.1031);\n    p3 += dot(p3, p3.yzx + 31.73);\n    return fract((p3.x + p3.y) * p3.z);\n}\n${fragmentMain}`,
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                fragmentColor,
                `${fragmentColor}\n    if (uJamosSpatialAquaMix > 0.0001) {\n        float jamosAquaY = clamp((vJamosSpatialAquaLocalPosition.y - uJamosSpatialAquaLocalYMin) * uJamosSpatialAquaLocalYInvRange, 0.0, 1.0);\n        float jamosAquaLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));\n        vec3 jamosAquaColor = mix(vec3(jamosAquaLuma), diffuseColor.rgb, clamp(uJamosSpatialAquaSaturation, 0.0, 1.4));\n        jamosAquaColor = mix(jamosAquaColor, vec3(jamosAquaLuma), clamp(uJamosSpatialAquaDiffusion * 0.38, 0.0, 0.82));\n        jamosAquaColor = mix(jamosAquaColor, uJamosSpatialAquaTint, clamp(uJamosSpatialAquaMilkOpacity * 0.76, 0.0, 0.76));\n        float jamosAquaVertical = mix(0.955, 1.07, smoothstep(0.0, 1.0, jamosAquaY));\n        float jamosAquaSheenBand = smoothstep(0.50, 0.97, jamosAquaY) * (1.0 - smoothstep(0.93, 1.0, jamosAquaY));\n        float jamosAquaGrain = (jamosSpatialAquaHash(vJamosSpatialAquaLocalPosition.xy * 41.0) - 0.5) * uJamosSpatialAquaNoise;\n        jamosAquaColor *= uJamosSpatialAquaBrightness * jamosAquaVertical;\n        jamosAquaColor += vec3(uJamosSpatialAquaSheen * jamosAquaSheenBand + jamosAquaGrain);\n        diffuseColor.rgb = mix(diffuseColor.rgb, jamosAquaColor, uJamosSpatialAquaMix);\n        float jamosAquaCoverage = clamp(uJamosSpatialAquaMilkOpacity * uJamosSpatialAquaMix, 0.0, 0.82);\n        diffuseColor.a = 1.0 - ((1.0 - diffuseColor.a) * (1.0 - jamosAquaCoverage));\n    }`,
            );
            material.userData.jamosXRSpatialAquaGlassCompileStatus = 'shader-augmented';
        }
        catch {
            material.userData.jamosXRSpatialAquaGlassCompileStatus = 'fallback-original-shader-augmentation-error';
        }
    };

    material.customProgramCacheKey = () => `${previousProgramCacheKey()}|${AQUA_PROGRAM_KEY}`;
    material.userData.jamosXRSpatialAquaGlassProgram = AQUA_PROGRAM_KEY;
    material.userData.jamosXRSpatialAquaGlassOwnership = 'generated-plate-only-progressive-shader-augmentation';
    material.needsUpdate = true;
    return Object.freeze({ kind: 'augmented' });
}

export class XRSpatialCardRailAquaGlassAuthority {
    scheduler = new XRFiniteEventKeyframeScheduler();
    presentationState = AQUA_STATE.DORMANT;
    aquaMix = 0;
    input = Object.freeze({
        presentation: PRESENTATION_INPUT.DORMANT,
        mode: resolveModeKind(getXRPresentationMode()),
        accessibility: resolveAccessibilityKind(sharedXRAccessibilitySessionAuthority.getState()),
    });
    registeredPlateCount = 0;
    augmentationFailureCount = 0;
    disposed = false;
    unsubscribeMode = () => undefined;
    unsubscribeAccessibility = () => undefined;
    requestFiniteFrameWork;
    clearTint = CLEAR_TINT.clone();
    frostedTint = FROSTED_TINT.clone();
    uniforms = {
        aquaMix: { value: 0 },
        diffusion: { value: CLEAR_PROFILE.diffusion },
        milkOpacity: { value: CLEAR_PROFILE.milkOpacity },
        brightness: { value: CLEAR_PROFILE.brightness },
        saturation: { value: CLEAR_PROFILE.saturation },
        sheen: { value: CLEAR_PROFILE.sheen },
        noise: { value: CLEAR_PROFILE.noise },
        tint: { value: CLEAR_TINT.clone() },
    };

    constructor(options = {}) {
        this.requestFiniteFrameWork = options.requestFiniteFrameWork ?? (() => undefined);
        this.commandMap = Object.freeze({
            'settle-dormant': (reason) => this.settleDormant(reason),
            'transition-clear': (reason) => this.beginTransition(AQUA_STATE.CLEAR, reason),
            'transition-frosted': (reason) => this.beginTransition(AQUA_STATE.FROSTED, reason),
        });
        this.unsubscribeMode = onXRPresentationModeChange((_xrActive, mode) => {
            this.acceptInput('mode', resolveModeKind(mode), `xr-mode:${mode}`);
        });
        this.unsubscribeAccessibility = sharedXRAccessibilitySessionAuthority.subscribe((state) => {
            this.acceptInput('accessibility', resolveAccessibilityKind(state), `accessibility:${state.kind}:r${state.revision}`);
        });
        this.reconcile('constructor');
    }

    setPresentationState(value, reason = 'rail-presentation') {
        const next = value === PRESENTATION_INPUT.PRESENTED ? PRESENTATION_INPUT.PRESENTED : PRESENTATION_INPUT.DORMANT;
        this.acceptInput('presentation', next, reason);
        return this.presentationState;
    }

    acceptInput(channel, value, reason) {
        if (this.disposed || this.input[channel] === value)
            return;
        this.input = Object.freeze({ ...this.input, [channel]: value });
        this.reconcile(reason);
    }

    reconcile(reason) {
        if (this.disposed)
            return;
        const target = resolveTargetState(this.input);
        const command = TARGET_COMMAND_BY_STATE[target] ?? 'settle-dormant';
        this.commandMap[command]?.(reason);
    }

    settleDormant(reason) {
        this.scheduler.cancel();
        this.applyMix(0, `dormant:${reason}`);
        this.presentationState = AQUA_STATE.DORMANT;
    }

    beginTransition(target, reason) {
        const targetMix = TARGET_MIX[target];
        const distance = Math.abs(targetMix - this.aquaMix);
        this.scheduler.cancel();
        if (distance <= EPSILON) {
            this.applyMix(targetMix, `settled:${reason}`);
            this.presentationState = target;
            return;
        }
        this.presentationState = TRANSIENT_STATE_BY_TARGET[target];
        const fromMix = this.aquaMix;
        const durationMs = Math.max(48, Math.round(TRANSITION_DURATION_MS * distance));
        for (let index = 1; index <= TRANSITION_KEYFRAME_COUNT; index += 1) {
            const linearProgress = index / TRANSITION_KEYFRAME_COUNT;
            const delayMs = Math.round(durationMs * linearProgress);
            this.scheduler.scheduleEvent(delayMs, () => {
                if (this.disposed)
                    return;
                const easedProgress = smoothstep01(linearProgress);
                this.applyMix(THREE.MathUtils.lerp(fromMix, targetMix, easedProgress), `transition:${reason}:${index}`);
                if (index === TRANSITION_KEYFRAME_COUNT)
                    this.presentationState = target;
            });
        }
    }

    applyMix(value, reason) {
        const mix = clamp01(value);
        this.aquaMix = mix;
        this.uniforms.aquaMix.value = mix;
        this.uniforms.diffusion.value = THREE.MathUtils.lerp(CLEAR_PROFILE.diffusion, FROSTED_PROFILE.diffusion, mix);
        this.uniforms.milkOpacity.value = THREE.MathUtils.lerp(CLEAR_PROFILE.milkOpacity, FROSTED_PROFILE.milkOpacity, mix);
        this.uniforms.brightness.value = THREE.MathUtils.lerp(CLEAR_PROFILE.brightness, FROSTED_PROFILE.brightness, mix);
        this.uniforms.saturation.value = THREE.MathUtils.lerp(CLEAR_PROFILE.saturation, FROSTED_PROFILE.saturation, mix);
        this.uniforms.sheen.value = THREE.MathUtils.lerp(CLEAR_PROFILE.sheen, FROSTED_PROFILE.sheen, mix);
        this.uniforms.noise.value = THREE.MathUtils.lerp(CLEAR_PROFILE.noise, FROSTED_PROFILE.noise, mix);
        this.uniforms.tint.value.lerpColors(this.clearTint, this.frostedTint, mix);
        try { this.requestFiniteFrameWork(`spatial-aqua:${reason}`); } catch { }
    }

    registerPlate(plate, metadata = {}) {
        if (this.disposed || !plate?.isMesh)
            return Object.freeze({ kind: 'ignored-invalid-plate' });
        const materials = Array.isArray(plate.material) ? plate.material : [plate.material];
        const localYRange = resolveLocalYRange(plate);
        let augmentedCount = 0;
        for (const material of materials) {
            try {
                const result = augmentSpatialPlateMaterial(material, this.uniforms, localYRange);
                if (result.kind === 'augmented' || result.kind === 'already-augmented')
                    augmentedCount += 1;
                else
                    this.augmentationFailureCount += 1;
            }
            catch {
                this.augmentationFailureCount += 1;
            }
        }
        this.registeredPlateCount += 1;
        plate.userData = plate.userData ?? {};
        plate.userData.jamosXRSpatialAquaGlassTarget = 'plate';
        plate.userData.jamosXRSpatialAquaGlassMetadata = metadata;
        return Object.freeze({
            kind: augmentedCount === materials.length ? 'registered' : 'progressive-fallback-partial',
            plateCount: 1,
            materialCount: materials.length,
            augmentedCount,
        });
    }

    getDiagnostics() {
        return Object.freeze({
            authority: 'XRSpatialCardRailAquaGlassAuthority',
            state: this.presentationState,
            input: this.input,
            aquaMix: this.aquaMix,
            scheduledKeyframes: this.scheduler.getScheduledCount(),
            registeredPlateCount: this.registeredPlateCount,
            augmentationFailureCount: this.augmentationFailureCount,
            target: 'generated Spatial card plate only',
            policy: 'event-driven-progressive-enhancement-no-frame-polling-no-new-geometry',
        });
    }

    dispose() {
        if (this.disposed)
            return;
        this.scheduler.cancel();
        try { this.unsubscribeMode?.(); } catch { }
        try { this.unsubscribeAccessibility?.(); } catch { }
        this.applyMix(0, 'dispose');
        this.presentationState = AQUA_STATE.DORMANT;
        this.disposed = true;
    }
}
