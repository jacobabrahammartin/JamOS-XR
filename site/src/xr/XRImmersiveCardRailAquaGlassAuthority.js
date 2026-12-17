import * as THREE from 'three';
import { getXRPresentationMode, onXRPresentationModeChange } from '../XRModeHooks.js';
import { sharedXRAccessibilitySessionAuthority } from './XRAccessibilitySessionAuthority.js';
import {
    XR_IMMERSIVE_ACCESSIBILITY_FROST_POLICY,
    XR_IMMERSIVE_ACCESSIBILITY_FROST_PROFILE,
} from './XRImmersiveCardRailAccessibilityFrostProfile.js';
import { XRFiniteEventKeyframeScheduler } from './transitions/XRFiniteEventKeyframeScheduler.js';

const AQUA_STATE = Object.freeze({
    DORMANT: 'dormant',
    CLEAR: 'clear',
    TRANSITIONING_TO_CLEAR: 'transitioning-to-clear',
    DARK_AQUA: 'dark-aqua',
    TRANSITIONING_TO_DARK_AQUA: 'transitioning-to-dark-aqua',
    ACCESSIBILITY_FROST: 'accessibility-frost',
    TRANSITIONING_TO_ACCESSIBILITY_FROST: 'transitioning-to-accessibility-frost',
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

// PASS69.458 semantic presentation table. AR always retains an Aqua treatment;
// Accessibility promotes that treatment to the stronger readability frost.
// VR remains original/clear unless Accessibility is explicitly active.
const TARGET_STATE_BY_INPUT = Object.freeze({
    dormant: Object.freeze({
        'outside-xr': Object.freeze({ 'outside-session': AQUA_STATE.DORMANT, inactive: AQUA_STATE.DORMANT, active: AQUA_STATE.DORMANT }),
        'xr-ar': Object.freeze({ 'outside-session': AQUA_STATE.DORMANT, inactive: AQUA_STATE.DORMANT, active: AQUA_STATE.DORMANT }),
        'xr-vr': Object.freeze({ 'outside-session': AQUA_STATE.DORMANT, inactive: AQUA_STATE.DORMANT, active: AQUA_STATE.DORMANT }),
    }),
    presented: Object.freeze({
        'outside-xr': Object.freeze({ 'outside-session': AQUA_STATE.DORMANT, inactive: AQUA_STATE.DORMANT, active: AQUA_STATE.DORMANT }),
        'xr-ar': Object.freeze({
            'outside-session': AQUA_STATE.DARK_AQUA,
            inactive: AQUA_STATE.DARK_AQUA,
            active: AQUA_STATE.ACCESSIBILITY_FROST,
        }),
        'xr-vr': Object.freeze({
            'outside-session': AQUA_STATE.CLEAR,
            inactive: AQUA_STATE.CLEAR,
            active: AQUA_STATE.ACCESSIBILITY_FROST,
        }),
    }),
});

const TRANSIENT_STATE_BY_TARGET = Object.freeze({
    [AQUA_STATE.CLEAR]: AQUA_STATE.TRANSITIONING_TO_CLEAR,
    [AQUA_STATE.DARK_AQUA]: AQUA_STATE.TRANSITIONING_TO_DARK_AQUA,
    [AQUA_STATE.ACCESSIBILITY_FROST]: AQUA_STATE.TRANSITIONING_TO_ACCESSIBILITY_FROST,
});

const TARGET_COMMAND_BY_STATE = Object.freeze({
    [AQUA_STATE.DORMANT]: 'settle-dormant',
    [AQUA_STATE.CLEAR]: 'transition-profile',
    [AQUA_STATE.DARK_AQUA]: 'transition-profile',
    [AQUA_STATE.ACCESSIBILITY_FROST]: 'transition-profile',
});

const TRANSITION_DURATION_MS = 210;
const TRANSITION_KEYFRAME_COUNT = 13;
const EPSILON = 1e-5;
const GLASS_BODY_CANONICAL_NAME = 'glass_backing_rounded_ROOT__GlassBody';
const GLASS_BODY_CANONICAL_NAME_LOWER = GLASS_BODY_CANONICAL_NAME.toLowerCase();
const AQUA_PROGRAM_KEY = 'jamos-xr-immersive-card-rail-aqua-glass-v2-pass69-458';

const CLEAR_PROFILE = Object.freeze({
    aquaMix: 0,
    diffusion: 0,
    milkOpacity: 0,
    brightness: 1,
    saturation: 1,
    sheen: 0,
    noise: 0,
    frostHaze: 0,
    ghostDiffusion: 0,
    edgeDarkening: 0,
    tintHex: 0xffffff,
});

// Default AR presentation: intentionally darker and denser than PASS69.455/456,
// but still airier than the dedicated Accessibility frost. This is the native
// Aqua/Aero glass appearance used whenever the Immersive rail is presented in AR
// and Accessibility is not active.
const DARK_AQUA_PROFILE = Object.freeze({
    aquaMix: 1.0,
    diffusion: 0.80,
    milkOpacity: 0.60,
    brightness: 0.72,
    saturation: 0.52,
    sheen: 0.115,
    noise: 0.010,
    frostHaze: 0.16,
    ghostDiffusion: 0.08,
    edgeDarkening: 0.06,
    tintHex: 0x5d7480,
});

const PROFILE_BY_STATE = Object.freeze({
    [AQUA_STATE.DORMANT]: CLEAR_PROFILE,
    [AQUA_STATE.CLEAR]: CLEAR_PROFILE,
    [AQUA_STATE.DARK_AQUA]: DARK_AQUA_PROFILE,
    [AQUA_STATE.ACCESSIBILITY_FROST]: XR_IMMERSIVE_ACCESSIBILITY_FROST_PROFILE,
});

const PROFILE_SCALAR_KEYS = Object.freeze([
    'aquaMix',
    'diffusion',
    'milkOpacity',
    'brightness',
    'saturation',
    'sheen',
    'noise',
    'frostHaze',
    'ghostDiffusion',
    'edgeDarkening',
]);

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

function matchesImmersiveGlassBodyName(name) {
    const value = String(name ?? '');
    if (!value)
        return false;
    const lower = value.toLowerCase();
    if (lower === GLASS_BODY_CANONICAL_NAME_LOWER)
        return true;
    if (!lower.startsWith(GLASS_BODY_CANONICAL_NAME_LOWER))
        return false;
    const suffix = value.slice(GLASS_BODY_CANONICAL_NAME.length);
    return suffix.length > 0 && /^[\s_-]/.test(suffix);
}

function isImmersiveAquaGlassBody(object) {
    if (!object?.isMesh)
        return false;
    // GLTFLoader sanitizes authored spaces to underscores and may add unique
    // suffixes to repeated node names. Prefer preserved authored identity when
    // available, then accept only canonical runtime names followed by a known
    // separator so similarly named foreground meshes cannot be enrolled.
    const authoredName = String(object?.userData?.name ?? '');
    const runtimeName = String(object?.name ?? '');
    return matchesImmersiveGlassBodyName(authoredName) || matchesImmersiveGlassBodyName(runtimeName);
}

function resolveLocalBounds(mesh) {
    try {
        const geometry = mesh?.geometry;
        if (!geometry)
            return Object.freeze({ minX: -0.5, invRangeX: 1, minY: -0.5, invRangeY: 1 });
        if (!geometry.boundingBox)
            geometry.computeBoundingBox?.();
        const minX = Number(geometry.boundingBox?.min?.x);
        const maxX = Number(geometry.boundingBox?.max?.x);
        const minY = Number(geometry.boundingBox?.min?.y);
        const maxY = Number(geometry.boundingBox?.max?.y);
        const rangeX = maxX - minX;
        const rangeY = maxY - minY;
        if (Number.isFinite(minX) && Number.isFinite(rangeX) && rangeX > 1e-6
            && Number.isFinite(minY) && Number.isFinite(rangeY) && rangeY > 1e-6) {
            return Object.freeze({
                minX,
                invRangeX: 1 / rangeX,
                minY,
                invRangeY: 1 / rangeY,
            });
        }
    }
    catch { }
    return Object.freeze({ minX: -0.5, invRangeX: 1, minY: -0.5, invRangeY: 1 });
}

function augmentImmersiveGlassMaterial(material, sharedUniforms, localBounds) {
    if (!material?.isMeshBasicMaterial)
        return Object.freeze({ kind: 'unsupported-material', materialType: String(material?.type ?? 'unknown') });
    material.userData = material.userData ?? {};
    if (material.userData.jamosXRImmersiveAquaGlassProgram === AQUA_PROGRAM_KEY)
        return Object.freeze({ kind: 'already-augmented' });

    const previousOnBeforeCompile = typeof material.onBeforeCompile === 'function'
        ? material.onBeforeCompile.bind(material)
        : null;
    const previousProgramCacheKey = typeof material.customProgramCacheKey === 'function'
        ? material.customProgramCacheKey.bind(material)
        : () => '';

    const localXMinUniform = { value: localBounds.minX };
    const localXInvRangeUniform = { value: localBounds.invRangeX };
    const localYMinUniform = { value: localBounds.minY };
    const localYInvRangeUniform = { value: localBounds.invRangeY };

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
                material.userData.jamosXRImmersiveAquaGlassCompileStatus = 'fallback-original-shader-markers-unavailable';
                return;
            }

            shader.uniforms.uJamosImmersiveAquaMix = sharedUniforms.aquaMix;
            shader.uniforms.uJamosImmersiveAquaDiffusion = sharedUniforms.diffusion;
            shader.uniforms.uJamosImmersiveAquaMilkOpacity = sharedUniforms.milkOpacity;
            shader.uniforms.uJamosImmersiveAquaBrightness = sharedUniforms.brightness;
            shader.uniforms.uJamosImmersiveAquaSaturation = sharedUniforms.saturation;
            shader.uniforms.uJamosImmersiveAquaSheen = sharedUniforms.sheen;
            shader.uniforms.uJamosImmersiveAquaNoise = sharedUniforms.noise;
            shader.uniforms.uJamosImmersiveAquaFrostHaze = sharedUniforms.frostHaze;
            shader.uniforms.uJamosImmersiveAquaGhostDiffusion = sharedUniforms.ghostDiffusion;
            shader.uniforms.uJamosImmersiveAquaEdgeDarkening = sharedUniforms.edgeDarkening;
            shader.uniforms.uJamosImmersiveAquaTint = sharedUniforms.tint;
            shader.uniforms.uJamosImmersiveAquaLocalXMin = localXMinUniform;
            shader.uniforms.uJamosImmersiveAquaLocalXInvRange = localXInvRangeUniform;
            shader.uniforms.uJamosImmersiveAquaLocalYMin = localYMinUniform;
            shader.uniforms.uJamosImmersiveAquaLocalYInvRange = localYInvRangeUniform;

            shader.vertexShader = shader.vertexShader.replace(
                vertexMain,
                `varying vec3 vJamosImmersiveAquaLocalPosition;\n${vertexMain}\n    vJamosImmersiveAquaLocalPosition = position;`,
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                fragmentDiffuseUniform,
                `${fragmentDiffuseUniform}\nvarying vec3 vJamosImmersiveAquaLocalPosition;\nuniform float uJamosImmersiveAquaMix;\nuniform float uJamosImmersiveAquaDiffusion;\nuniform float uJamosImmersiveAquaMilkOpacity;\nuniform float uJamosImmersiveAquaBrightness;\nuniform float uJamosImmersiveAquaSaturation;\nuniform float uJamosImmersiveAquaSheen;\nuniform float uJamosImmersiveAquaNoise;\nuniform float uJamosImmersiveAquaFrostHaze;\nuniform float uJamosImmersiveAquaGhostDiffusion;\nuniform float uJamosImmersiveAquaEdgeDarkening;\nuniform vec3 uJamosImmersiveAquaTint;\nuniform float uJamosImmersiveAquaLocalXMin;\nuniform float uJamosImmersiveAquaLocalXInvRange;\nuniform float uJamosImmersiveAquaLocalYMin;\nuniform float uJamosImmersiveAquaLocalYInvRange;`,
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                fragmentMain,
                `float jamosImmersiveAquaHash(vec2 p) {\n    vec3 p3 = fract(vec3(p.xyx) * 0.1031);\n    p3 += dot(p3, p3.yzx + 33.33);\n    return fract((p3.x + p3.y) * p3.z);\n}\n${fragmentMain}`,
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                fragmentColor,
                `${fragmentColor}\n    if (uJamosImmersiveAquaMix > 0.0001) {\n        vec2 jamosAquaUv = clamp(vec2(\n            (vJamosImmersiveAquaLocalPosition.x - uJamosImmersiveAquaLocalXMin) * uJamosImmersiveAquaLocalXInvRange,\n            (vJamosImmersiveAquaLocalPosition.y - uJamosImmersiveAquaLocalYMin) * uJamosImmersiveAquaLocalYInvRange\n        ), 0.0, 1.0);\n        float jamosAquaLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));\n        float jamosAquaDiffusion = clamp(uJamosImmersiveAquaDiffusion, 0.0, 1.0);\n        vec3 jamosAquaColor = mix(diffuseColor.rgb, vec3(jamosAquaLuma), jamosAquaDiffusion * 0.72);\n        jamosAquaColor = mix(vec3(dot(jamosAquaColor, vec3(0.2126, 0.7152, 0.0722))), jamosAquaColor, clamp(uJamosImmersiveAquaSaturation, 0.0, 1.2));\n        float jamosAquaMilk = clamp(uJamosImmersiveAquaMilkOpacity, 0.0, 1.0);\n        jamosAquaColor = mix(jamosAquaColor, uJamosImmersiveAquaTint, clamp(jamosAquaMilk * 0.80, 0.0, 0.86));\n\n        vec2 jamosAquaCentered = (jamosAquaUv - vec2(0.5, 0.46)) * vec2(0.90, 1.16);\n        float jamosAquaRadius = length(jamosAquaCentered);\n        float jamosAquaGhost = 1.0 - smoothstep(0.12, 0.76, jamosAquaRadius);\n        jamosAquaColor = mix(jamosAquaColor, uJamosImmersiveAquaTint * 1.035, clamp(jamosAquaGhost * uJamosImmersiveAquaGhostDiffusion, 0.0, 0.36));\n\n        float jamosAquaCloud = 0.5 + 0.5 * sin((jamosAquaUv.x * 5.3) + sin(jamosAquaUv.y * 4.1)) * sin((jamosAquaUv.y * 4.7) + cos(jamosAquaUv.x * 3.2));\n        float jamosAquaHaze = clamp(uJamosImmersiveAquaFrostHaze * (0.08 + (0.09 * jamosAquaCloud)), 0.0, 0.22);\n        float jamosAquaPostLuma = dot(jamosAquaColor, vec3(0.2126, 0.7152, 0.0722));\n        jamosAquaColor = mix(jamosAquaColor, vec3(jamosAquaPostLuma), jamosAquaHaze);\n\n        float jamosAquaVertical = mix(0.90, 1.015, smoothstep(0.0, 1.0, jamosAquaUv.y));\n        float jamosAquaSheenBand = smoothstep(0.58, 0.965, jamosAquaUv.y) * (1.0 - smoothstep(0.935, 1.0, jamosAquaUv.y));\n        float jamosAquaEdge = smoothstep(0.42, 0.76, jamosAquaRadius);\n        float jamosAquaGrain = (jamosImmersiveAquaHash(vJamosImmersiveAquaLocalPosition.xy * 43.0) - 0.5) * uJamosImmersiveAquaNoise;\n        jamosAquaColor *= uJamosImmersiveAquaBrightness * jamosAquaVertical * (1.0 - (uJamosImmersiveAquaEdgeDarkening * jamosAquaEdge));\n        jamosAquaColor += vec3((uJamosImmersiveAquaSheen * jamosAquaSheenBand) + jamosAquaGrain);\n        diffuseColor.rgb = mix(diffuseColor.rgb, jamosAquaColor, uJamosImmersiveAquaMix);\n        float jamosAquaCoverage = clamp(jamosAquaMilk * uJamosImmersiveAquaMix, 0.0, 0.86);\n        diffuseColor.a = 1.0 - ((1.0 - diffuseColor.a) * (1.0 - jamosAquaCoverage));\n    }`,
            );
            material.userData.jamosXRImmersiveAquaGlassCompileStatus = 'shader-augmented';
        }
        catch {
            material.userData.jamosXRImmersiveAquaGlassCompileStatus = 'fallback-original-shader-augmentation-error';
        }
    };

    material.customProgramCacheKey = () => `${previousProgramCacheKey()}|${AQUA_PROGRAM_KEY}`;
    material.userData.jamosXRImmersiveAquaGlassProgram = AQUA_PROGRAM_KEY;
    material.userData.jamosXRImmersiveAquaGlassOwnership = 'GlassBody-only-progressive-shader-augmentation';
    material.needsUpdate = true;
    return Object.freeze({ kind: 'augmented' });
}

function profileColor(profile) {
    return new THREE.Color(Number(profile?.tintHex ?? CLEAR_PROFILE.tintHex));
}

export class XRImmersiveCardRailAquaGlassAuthority {
    scheduler = new XRFiniteEventKeyframeScheduler();
    presentationState = AQUA_STATE.DORMANT;
    targetState = AQUA_STATE.DORMANT;
    aquaMix = 0;
    input = Object.freeze({
        presentation: PRESENTATION_INPUT.DORMANT,
        mode: resolveModeKind(getXRPresentationMode()),
        accessibility: resolveAccessibilityKind(sharedXRAccessibilitySessionAuthority.getState()),
    });
    registeredCardCount = 0;
    registeredGlassBodyCount = 0;
    augmentationFailureCount = 0;
    disposed = false;
    unsubscribeMode = () => undefined;
    unsubscribeAccessibility = () => undefined;
    requestFiniteFrameWork;
    uniforms = {
        aquaMix: { value: CLEAR_PROFILE.aquaMix },
        diffusion: { value: CLEAR_PROFILE.diffusion },
        milkOpacity: { value: CLEAR_PROFILE.milkOpacity },
        brightness: { value: CLEAR_PROFILE.brightness },
        saturation: { value: CLEAR_PROFILE.saturation },
        sheen: { value: CLEAR_PROFILE.sheen },
        noise: { value: CLEAR_PROFILE.noise },
        frostHaze: { value: CLEAR_PROFILE.frostHaze },
        ghostDiffusion: { value: CLEAR_PROFILE.ghostDiffusion },
        edgeDarkening: { value: CLEAR_PROFILE.edgeDarkening },
        tint: { value: profileColor(CLEAR_PROFILE) },
    };

    constructor(options = {}) {
        this.requestFiniteFrameWork = options.requestFiniteFrameWork ?? (() => undefined);
        this.commandMap = Object.freeze({
            'settle-dormant': (target, reason) => this.settleDormant(reason),
            'transition-profile': (target, reason) => this.beginProfileTransition(target, reason),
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
        this.commandMap[command]?.(target, reason);
    }

    settleDormant(reason) {
        this.scheduler.cancel();
        this.targetState = AQUA_STATE.DORMANT;
        this.applyProfile(CLEAR_PROFILE, `dormant:${reason}`);
        this.presentationState = AQUA_STATE.DORMANT;
    }

    beginProfileTransition(target, reason) {
        const targetProfile = PROFILE_BY_STATE[target] ?? CLEAR_PROFILE;
        const fromProfile = this.snapshotCurrentProfile();
        const distance = this.profileDistance(fromProfile, targetProfile);
        this.scheduler.cancel();
        this.targetState = target;
        if (distance <= EPSILON) {
            this.applyProfile(targetProfile, `settled:${reason}`);
            this.presentationState = target;
            return;
        }

        this.presentationState = TRANSIENT_STATE_BY_TARGET[target] ?? AQUA_STATE.TRANSITIONING_TO_CLEAR;
        const fromTint = this.uniforms.tint.value.clone();
        const toTint = profileColor(targetProfile);
        for (let index = 1; index <= TRANSITION_KEYFRAME_COUNT; index += 1) {
            const linearProgress = index / TRANSITION_KEYFRAME_COUNT;
            const delayMs = Math.round(TRANSITION_DURATION_MS * linearProgress);
            this.scheduler.scheduleEvent(delayMs, () => {
                if (this.disposed || this.targetState !== target)
                    return;
                const easedProgress = smoothstep01(linearProgress);
                this.applyInterpolatedProfile(fromProfile, targetProfile, fromTint, toTint, easedProgress, `transition:${reason}:${index}`);
                if (index === TRANSITION_KEYFRAME_COUNT) {
                    this.applyProfile(targetProfile, `settled:${reason}`);
                    this.presentationState = target;
                }
            });
        }
    }

    snapshotCurrentProfile() {
        return Object.freeze({
            aquaMix: Number(this.uniforms.aquaMix.value),
            diffusion: Number(this.uniforms.diffusion.value),
            milkOpacity: Number(this.uniforms.milkOpacity.value),
            brightness: Number(this.uniforms.brightness.value),
            saturation: Number(this.uniforms.saturation.value),
            sheen: Number(this.uniforms.sheen.value),
            noise: Number(this.uniforms.noise.value),
            frostHaze: Number(this.uniforms.frostHaze.value),
            ghostDiffusion: Number(this.uniforms.ghostDiffusion.value),
            edgeDarkening: Number(this.uniforms.edgeDarkening.value),
            tintHex: this.uniforms.tint.value.getHex(),
        });
    }

    profileDistance(fromProfile, toProfile) {
        let maxDistance = 0;
        for (const key of PROFILE_SCALAR_KEYS) {
            maxDistance = Math.max(maxDistance, Math.abs(Number(fromProfile[key]) - Number(toProfile[key])));
        }
        const fromTint = profileColor(fromProfile);
        const toTint = profileColor(toProfile);
        const tintDistance = Math.sqrt(
            ((fromTint.r - toTint.r) ** 2)
            + ((fromTint.g - toTint.g) ** 2)
            + ((fromTint.b - toTint.b) ** 2)
        );
        maxDistance = Math.max(maxDistance, tintDistance);
        return maxDistance;
    }

    applyInterpolatedProfile(fromProfile, toProfile, fromTint, toTint, t, reason) {
        const mix = clamp01(t);
        for (const key of PROFILE_SCALAR_KEYS) {
            this.uniforms[key].value = THREE.MathUtils.lerp(Number(fromProfile[key]), Number(toProfile[key]), mix);
        }
        this.aquaMix = clamp01(this.uniforms.aquaMix.value);
        this.uniforms.aquaMix.value = this.aquaMix;
        this.uniforms.tint.value.lerpColors(fromTint, toTint, mix);
        try { this.requestFiniteFrameWork(`immersive-aqua:${reason}`); } catch { }
    }

    applyProfile(profile, reason) {
        for (const key of PROFILE_SCALAR_KEYS)
            this.uniforms[key].value = Number(profile[key]);
        this.aquaMix = clamp01(this.uniforms.aquaMix.value);
        this.uniforms.aquaMix.value = this.aquaMix;
        this.uniforms.tint.value.setHex(Number(profile.tintHex ?? CLEAR_PROFILE.tintHex));
        try { this.requestFiniteFrameWork(`immersive-aqua:${reason}`); } catch { }
    }

    registerCardRoot(cardRoot, metadata = {}) {
        if (this.disposed || !cardRoot?.traverse)
            return Object.freeze({ kind: 'ignored-invalid-card-root' });
        const targets = [];
        cardRoot.traverse((object) => {
            if (isImmersiveAquaGlassBody(object))
                targets.push(object);
        });
        this.registeredCardCount += 1;
        if (targets.length !== 1) {
            this.augmentationFailureCount += 1;
            cardRoot.userData = cardRoot.userData ?? {};
            cardRoot.userData.jamosXRImmersiveAquaGlassRegistration = {
                kind: 'fallback-original-glassbody-target-count-mismatch',
                targetCount: targets.length,
                metadata,
            };
            return Object.freeze({ kind: 'fallback-original-glass', targetCount: targets.length });
        }
        const mesh = targets[0];
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const localBounds = resolveLocalBounds(mesh);
        let augmentedCount = 0;
        for (const material of materials) {
            try {
                const result = augmentImmersiveGlassMaterial(material, this.uniforms, localBounds);
                if (result.kind === 'augmented' || result.kind === 'already-augmented')
                    augmentedCount += 1;
                else
                    this.augmentationFailureCount += 1;
            }
            catch {
                this.augmentationFailureCount += 1;
            }
        }
        this.registeredGlassBodyCount += 1;
        mesh.userData = mesh.userData ?? {};
        mesh.userData.jamosXRImmersiveAquaGlassTarget = 'GlassBody';
        mesh.userData.jamosXRImmersiveAquaGlassMetadata = metadata;
        return Object.freeze({
            kind: augmentedCount === materials.length ? 'registered' : 'progressive-fallback-partial',
            glassBodyCount: 1,
            materialCount: materials.length,
            augmentedCount,
        });
    }

    getDiagnostics() {
        return Object.freeze({
            authority: 'XRImmersiveCardRailAquaGlassAuthority',
            state: this.presentationState,
            targetState: this.targetState,
            input: this.input,
            aquaMix: this.aquaMix,
            profile: this.snapshotCurrentProfile(),
            scheduledKeyframes: this.scheduler.getScheduledCount(),
            registeredCardCount: this.registeredCardCount,
            registeredGlassBodyCount: this.registeredGlassBodyCount,
            augmentationFailureCount: this.augmentationFailureCount,
            target: 'canonical GlassBody identity including GLTFLoader separator/unique suffixes only',
            semanticPolicy: 'AR-inactive=dark-aqua; AR-active=accessibility-frost; VR-inactive=clear; VR-active=accessibility-frost',
            accessibilityFrostPolicy: XR_IMMERSIVE_ACCESSIBILITY_FROST_POLICY,
            policy: 'event-driven-progressive-enhancement-no-frame-polling-no-new-geometry-no-scene-backdrop-capture',
        });
    }

    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.scheduler.cancel();
        try { this.unsubscribeMode?.(); } catch { }
        try { this.unsubscribeAccessibility?.(); } catch { }
        this.applyProfile(CLEAR_PROFILE, 'dispose');
        this.targetState = AQUA_STATE.DORMANT;
        this.presentationState = AQUA_STATE.DORMANT;
    }
}
