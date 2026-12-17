// @ts-nocheck
import * as THREE from 'three';
import { XRRetroMouseAtlasFlipbookPlayer } from './XRRetroMouseAtlasFlipbookPlayer.js';
import { sharedJamOSXRAssetRegistry } from '../assets/JamOSXRAssetRegistry.js';
import { XRNativeCursorTrailAuthority } from './XRNativeCursorTrailAuthority.js';
import { XRNativeCursorRippleAuthority } from './XRNativeCursorRippleAuthority.js';
import { XR_CURSOR_HOVER_GLASS_EFFECT_EVENT } from './XRCursorHoverGlassEffect.js';
const DEFAULT_SKIN = {
    enabled: true,
    animationSpeedMs: 45,
    assets: {
        arrow: '/images/cursor-arrow.png',
        handOpen: '/images/hand-01-open.png',
        handClosed: '/images/hand-07-powered.png',
        grabSequence: [
            '/images/hand-01-open.png',
            '/images/hand-02-closing.png',
            '/images/hand-03-closed.png',
            '/images/hand-04-fist.png',
            '/images/hand-05-ignite.png',
            '/images/hand-06-spread.png',
            '/images/hand-07-powered.png',
        ],
    },
    sizesPx: {
        arrow: 32,
        hand: 32,
        grab: 32,
    },
};
const DEFAULT_APEX_OFFSET_PX = { x: 0, y: -14 };
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const TMP_VEC3 = new THREE.Vector3();
const TMP_QUAT = new THREE.Quaternion();
const TMP_NORMAL = new THREE.Vector3();
const TMP_CURSOR_WORLD_POSITION = new THREE.Vector3();
const TMP_CURSOR_SEMANTIC_POSITION = new THREE.Vector3();
const AUTHORED_CURSOR_DEFAULT_ASSET_ID = 'xr-native-mesh-cursor';
const XR_NATIVE_CURSOR_DEFAULT_WORLD_SIZE_METERS = 0.11;
const INTERACTION_SIGNAL_HOVER = 1;
const INTERACTION_SIGNAL_PRESSED = 2;
const INTERACTION_SIGNAL_GRABBED = 4;
const XR_NATIVE_CURSOR_VISUAL_PROFILES = Object.freeze({
    'authored-mesh': Object.freeze({ authoredMesh: true, minimalNative: false, helperRoot: true }),
    'minimal-native': Object.freeze({ authoredMesh: false, minimalNative: true, helperRoot: true }),
    hidden: Object.freeze({ authoredMesh: false, minimalNative: false, helperRoot: true }),
});
const XR_NATIVE_CURSOR_INTERACTION_STATE_BY_SIGNAL_MASK = Object.freeze([
    'idle',
    'hover',
    'pressed',
    'pressed',
    'grabbed',
    'grabbed',
    'grabbed',
    'grabbed',
]);
const XR_NATIVE_CURSOR_INTERACTION_PROFILES = Object.freeze({
    idle: Object.freeze({ scale: 1, minimalOpacity: 0.28 }),
    hover: Object.freeze({ scale: 1.06, minimalOpacity: 0.42 }),
    pressed: Object.freeze({ scale: 0.94, minimalOpacity: 0.56 }),
    grabbed: Object.freeze({ scale: 0.9, minimalOpacity: 0.62 }),
});
const XR_NATIVE_CURSOR_GLASS_FILL_OPACITY_FACTOR = 0.07;
const XR_NATIVE_CURSOR_GLASS_OUTLINE_OPACITY_FACTOR = 0.46;
const XR_NATIVE_CURSOR_GLASS_ENTER_SPEED = 16;
const XR_NATIVE_CURSOR_GLASS_EXIT_SPEED = 12;
const XR_NATIVE_CURSOR_GLASS_SETTLE_EPSILON = 0.002;
const XR_NATIVE_CURSOR_BASE_STATE_BY_INTERACTION = Object.freeze({
    idle: 'arrow',
    hover: 'hover',
    pressed: 'hover',
    grabbed: 'grab',
});
const XR_NATIVE_CURSOR_MOTION_EFFECT_PROFILES = Object.freeze({
    idle: Object.freeze({ semantic: 'drag', trailStrength: 0.42, rippleStrength: 0.72, rippleRadius: 0.085 }),
    hover: Object.freeze({ semantic: 'hover', trailStrength: 0.72, rippleStrength: 1.0, rippleRadius: 0.12 }),
    pressed: Object.freeze({ semantic: 'press', trailStrength: 0.98, rippleStrength: 1.08, rippleRadius: 0.15 }),
    grabbed: Object.freeze({ semantic: 'grab', trailStrength: 1.12, rippleStrength: 1.12, rippleRadius: 0.18 }),
});
const XR_NATIVE_CURSOR_SEMANTIC_BURST_PROFILES = Object.freeze({
    hover: Object.freeze({ radius: 0.145, strength: 1.0 }),
    press: Object.freeze({ radius: 0.19, strength: 1.18 }),
    release: Object.freeze({ radius: 0.23, strength: 1.05 }),
    grab: Object.freeze({ radius: 0.25, strength: 1.25 }),
    pinch: Object.freeze({ radius: 0.18, strength: 1.12 }),
});
const ignoreXRNativeCursorRaycast = () => { };
function mergeSkinConfig(input) {
    return {
        ...DEFAULT_SKIN,
        ...input,
        assets: {
            ...DEFAULT_SKIN.assets,
            ...(input?.assets ?? {}),
            grabSequence: input?.assets?.grabSequence ?? DEFAULT_SKIN.assets.grabSequence,
        },
        sizesPx: {
            ...DEFAULT_SKIN.sizesPx,
            ...(input?.sizesPx ?? {}),
        },
        atlas: input?.atlas,
    };
}
function makeTransparentMaterial(opacity = 1) {
    return new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity,
        depthTest: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
    });
}
function boxFromCertifiedLocalBounds(certified) {
    const min = certified?.min;
    const max = certified?.max;
    if (!Array.isArray(min) || !Array.isArray(max) || min.length < 3 || max.length < 3)
        return null;
    if (![...min.slice(0, 3), ...max.slice(0, 3)].every(Number.isFinite))
        return null;
    const box = new THREE.Box3(
        new THREE.Vector3(min[0], min[1], min[2]),
        new THREE.Vector3(max[0], max[1], max[2]),
    );
    return box.isEmpty() ? null : box;
}
function writeSafeNormal(out, normal, camera) {
    void camera;
    if (normal && normal.lengthSq() > 0.000001) {
        return out.copy(normal).normalize();
    }
    // Pass 69.17: Jam OS XR UI/cursor visuals must not derive orientation from
    // the headset camera. If a hit normal is absent, use a stable local forward
    // normal rather than making the cursor face the user's head.
    return out.set(0, 0, 1);
}
function alignObjectToNormal(object, normal) {
    TMP_QUAT.setFromUnitVectors(Z_AXIS, normal);
    object.quaternion.copy(TMP_QUAT);
}
function roundedRectShape(width, height, radius) {
    const w = Math.max(0.0001, width);
    const h = Math.max(0.0001, height);
    const r = Math.max(0, Math.min(radius, w * 0.5, h * 0.5));
    const x = -w * 0.5;
    const y = -h * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r);
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    return shape;
}
function roundedRectFrameGeometry(width, height, radius, thickness) {
    const outer = roundedRectShape(width, height, radius);
    const innerWidth = Math.max(0.0001, width - thickness * 2);
    const innerHeight = Math.max(0.0001, height - thickness * 2);
    const innerRadius = Math.max(0, radius - thickness);
    outer.holes.push(roundedRectShape(innerWidth, innerHeight, innerRadius));
    return new THREE.ShapeGeometry(outer, 24);
}
function circleFrameGeometry(radius, thickness) {
    const outerRadius = Math.max(0.001, radius);
    const innerRadius = Math.max(0.0005, outerRadius - Math.max(0.0005, thickness));
    return new THREE.RingGeometry(innerRadius, outerRadius, 72, 1);
}
export class XRNativeCursorSystem {
    group = new THREE.Group();
    cursorRoot = new THREE.Group();
    authoredCursorPresentationRoot = new THREE.Group();
    authoredCursorModelRoot = new THREE.Group();
    retroSkinRoot = new THREE.Group();
    magnifierRoot = new THREE.Group();
    reticleAssistRoot = new THREE.Group();
    textureLoader;
    skin;
    cursorWorldSize;
    authoredCursorWorldSize;
    authoredCursorAssetId;
    normalOffsetMeters;
    apexOffsetPx;
    fallbackDistanceMeters;
    wakeMinDistanceMeters;
    waterRippleField;
    trailMesh;
    trailAuthority;
    rippleAuthority;
    trailSettingEventHandler;
    rippleSettingEventHandler;
    listeners = new Set();
    textureCache = new Map();
    retroAtlasPlayer;
    camera;
    installed = false;
    disposed = false;
    visualState;
    ownershipActive = false;
    controllerRayBindingActive = false;
    hitState = { hasHit: false, sourceKind: 'unknown', handedness: 'none' };
    interactionSignalMask = 0;
    interactionState = 'idle';
    currentFrameIndex = 0;
    frameAccumulatorSeconds = 0;
    lastBaseVisualState = 'arrow';
    currentMode = 'arrow';
    entryGlowSeconds = 0;
    cooldownGlowSeconds = 0;
    magnifierTarget = null;
    magnifierRouteContext = "home";
    magnifierAllowedForCurrentRoute = false;
    lastMagnifierRejectedReason = "off-by-default";
    lastCursorPoint = new THREE.Vector3();
    hasLastCursorPoint = false;
    lensTextureClone = null;
    lensSourceTexture = null;
    authoredCursorInstance = null;
    authoredCursorLoadPromise = null;
    authoredCursorReady = false;
    authoredCursorLoadFailed = false;
    lastAppliedVisualProfileKey = -1;
    lastAppliedInteractionState = null;
    cursorGlassMaterialBindings = [];
    cursorGlassCurrent = 0;
    cursorGlassTarget = 0;
    reticleBaseOpacity = XR_NATIVE_CURSOR_INTERACTION_PROFILES.idle.minimalOpacity;
    cursorGlassEventHandler;
    arrowMaterial = makeTransparentMaterial(1);
    handMaterial = makeTransparentMaterial(1);
    entryGlowMaterial = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    cooldownGlowMaterial = new THREE.MeshBasicMaterial({ color: 0xff9f2f, transparent: true, opacity: 0, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    reticleMaterial = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.34, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    magnifierLensMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.94, depthTest: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    magnifierBorderMaterial = new THREE.MeshBasicMaterial({ color: 0xff9f2f, transparent: true, opacity: 0.86, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    magnifierGlareMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    arrowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.arrowMaterial);
    handPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.handMaterial);
    entryGlowPlane = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.72, 64), this.entryGlowMaterial);
    cooldownGlowPlane = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.72, 64), this.cooldownGlowMaterial);
    reticleRing = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.024, 48), this.reticleMaterial);
    magnifierLens = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.magnifierLensMaterial);
    magnifierBorder = new THREE.Mesh(circleFrameGeometry(0.08, 0.006), this.magnifierBorderMaterial);
    magnifierGlare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.magnifierGlareMaterial);
    magnifierConfig;
    constructor(options = {}) {
        this.textureLoader = options.textureLoader ?? new THREE.TextureLoader();
        for (const [role, material] of [
            ['arrow-plane', this.arrowMaterial],
            ['hand-plane', this.handMaterial],
            ['magnifier-lens-plane', this.magnifierLensMaterial],
            ['magnifier-glare-plane', this.magnifierGlareMaterial],
        ]) {
            material.forceSinglePass = true;
            material.userData = {
                ...(material.userData ?? {}),
                jamosXRTransparentSinglePassCertification: 'PASS69.509-explicit-PlaneGeometry-transparent-DoubleSide',
                jamosXRTransparentSinglePassRole: role,
            };
        }
        this.skin = mergeSkinConfig(options.skin);
        this.camera = options.camera ?? null;
        const requestedCursorWorldSize = Number(options.cursorWorldSize ?? XR_NATIVE_CURSOR_DEFAULT_WORLD_SIZE_METERS);
        this.cursorWorldSize = Number.isFinite(requestedCursorWorldSize)
            ? Math.max(0.001, requestedCursorWorldSize)
            : XR_NATIVE_CURSOR_DEFAULT_WORLD_SIZE_METERS;
        const requestedAuthoredCursorWorldSize = Number(options.authoredCursorWorldSize ?? this.cursorWorldSize);
        this.authoredCursorWorldSize = Number.isFinite(requestedAuthoredCursorWorldSize)
            ? Math.max(0.001, requestedAuthoredCursorWorldSize)
            : this.cursorWorldSize;
        this.authoredCursorAssetId = String(options.authoredCursorAssetId ?? AUTHORED_CURSOR_DEFAULT_ASSET_ID).trim()
            || AUTHORED_CURSOR_DEFAULT_ASSET_ID;
        this.normalOffsetMeters = Math.max(0, options.normalOffsetMeters ?? 0.012);
        this.apexOffsetPx = options.apexOffsetPx ?? DEFAULT_APEX_OFFSET_PX;
        this.fallbackDistanceMeters = Math.max(0.05, options.fallbackDistanceMeters ?? 1.65);
        this.wakeMinDistanceMeters = Math.max(0.0001, options.wakeMinDistanceMeters ?? 0.012);
        this.visualState = options.visualState ?? (options.visible === false ? 'hidden' : 'authored-mesh');
        this.waterRippleField = options.waterRippleField ?? null;
        this.trailMesh = options.trailMesh ?? null;
        this.trailAuthority = new XRNativeCursorTrailAuthority({
            trailMesh: this.trailMesh,
            preferenceEnabled: options.trailPreferenceEnabled !== false,
            onStateChange: (snapshot) => this.publishTrailAuthorityState(snapshot),
        });
        this.rippleAuthority = new XRNativeCursorRippleAuthority({
            rippleField: this.waterRippleField,
            available: options.rippleAvailable !== false,
            preferenceEnabled: options.ripplePreferenceEnabled === true,
            onStateChange: (snapshot) => this.publishRippleAuthorityState(snapshot),
        });
        this.trailSettingEventHandler = typeof window !== 'undefined'
            ? ((event) => {
                const detail = event.detail ?? {};
                if (typeof detail.enabled !== 'boolean')
                    return;
                this.setTrailPreferenceEnabled(detail.enabled, String(detail.reason ?? 'settings-event'));
            })
            : null;
        if (this.trailSettingEventHandler) {
            window.addEventListener('jamos:xr-native-cursor-trail-setting', this.trailSettingEventHandler);
        }
        this.rippleSettingEventHandler = typeof window !== 'undefined'
            ? ((event) => {
                const detail = event.detail ?? {};
                // PASS69.282: malformed events are ignored. The ripple authority also
                // enforces the deployed availability gate, so a true event cannot
                // activate a dormant ripple feature.
                if (typeof detail.enabled !== 'boolean')
                    return;
                this.setRipplePreferenceEnabled(detail.enabled, String(detail.reason ?? 'settings-event'));
            })
            : null;
        if (this.rippleSettingEventHandler) {
            window.addEventListener('jamos:xr-native-cursor-ripple-setting', this.rippleSettingEventHandler);
        }
        this.cursorGlassEventHandler = typeof window !== 'undefined'
            ? ((event) => {
                const detail = event.detail;
                this.cursorGlassTarget = detail?.active ? 1 : 0;
                this.applyCursorGlassVisualState();
            })
            : null;
        if (this.cursorGlassEventHandler) {
            window.addEventListener(XR_CURSOR_HOVER_GLASS_EFFECT_EVENT, this.cursorGlassEventHandler);
        }
        this.magnifierConfig = {
            defaultZoom: options.magnifier?.defaultZoom ?? 1.62,
            defaultCircleDiameter: options.magnifier?.defaultCircleDiameter ?? 0.16,
            defaultRoundedWidth: options.magnifier?.defaultRoundedWidth ?? 0.22,
            defaultRoundedHeight: options.magnifier?.defaultRoundedHeight ?? 0.15,
            borderThickness: options.magnifier?.borderThickness ?? 0.008,
            glareOpacity: options.magnifier?.glareOpacity ?? 0.18,
        };
        this.retroAtlasPlayer = this.createRetroAtlasPlayer();
        this.group.name = 'XRNativeCursorSystem';
        this.cursorRoot.name = 'XRNativeCursorRayEndRoot';
        this.authoredCursorPresentationRoot.name = 'XRNativeAuthoredCursorPresentationRoot';
        this.authoredCursorModelRoot.name = 'XRNativeAuthoredCursorNormalizedModelRoot';
        this.retroSkinRoot.name = 'XRNativeRetroCursorSkin';
        this.magnifierRoot.name = 'XRNativeProjectIconMagnifier';
        this.reticleAssistRoot.name = 'XRNativeCursorReticleAssist';
        this.group.userData = {
            ...(this.group.userData ?? {}),
            jamosXRSpatialAtmosphereExempt: true,
            jamosXRInputPresentation: true,
        };
        this.setupSceneGraph();
        this.preloadCursorTextures();
        this.applyCursorTextureFrame();
        this.applyInteractionProfile(true);
        this.applyVisualProfile(true, 'constructor');
        if (options.root) {
            this.install(options.root);
        }
    }
    install(root) {
        if (this.disposed)
            return;
        if (this.installed && this.group.parent === root)
            return;
        this.group.removeFromParent();
        root.add(this.group);
        this.installed = true;
    }
    uninstall() {
        this.group.removeFromParent();
        this.installed = false;
        this.clearTransientState();
    }
    dispose() {
        if (this.disposed)
            return;
        this.uninstall();
        this.disposeLensClone();
        if (this.authoredCursorInstance) {
            sharedJamOSXRAssetRegistry.setDormancy(this.authoredCursorInstance, 'loaded-hidden', 'cursor-dispose');
            this.authoredCursorInstance.removeFromParent();
            sharedJamOSXRAssetRegistry.releaseInstance(this.authoredCursorInstance);
            this.authoredCursorInstance = null;
        }
        this.authoredCursorModelRoot.clear();
        this.arrowPlane.geometry.dispose();
        this.handPlane.geometry.dispose();
        this.entryGlowPlane.geometry.dispose();
        this.cooldownGlowPlane.geometry.dispose();
        this.reticleRing.geometry.dispose();
        this.magnifierLens.geometry.dispose();
        this.magnifierBorder.geometry.dispose();
        this.magnifierGlare.geometry.dispose();
        this.retroAtlasPlayer?.dispose();
        this.arrowMaterial.dispose();
        this.handMaterial.dispose();
        this.entryGlowMaterial.dispose();
        this.cooldownGlowMaterial.dispose();
        this.reticleMaterial.dispose();
        this.magnifierLensMaterial.dispose();
        this.magnifierBorderMaterial.dispose();
        this.magnifierGlareMaterial.dispose();
        if (this.trailSettingEventHandler && typeof window !== 'undefined') {
            window.removeEventListener('jamos:xr-native-cursor-trail-setting', this.trailSettingEventHandler);
        }
        if (this.rippleSettingEventHandler && typeof window !== 'undefined') {
            window.removeEventListener('jamos:xr-native-cursor-ripple-setting', this.rippleSettingEventHandler);
        }
        if (this.cursorGlassEventHandler && typeof window !== 'undefined') {
            window.removeEventListener(XR_CURSOR_HOVER_GLASS_EFFECT_EVENT, this.cursorGlassEventHandler);
        }
        this.trailAuthority.dispose('native-cursor-dispose');
        this.rippleAuthority.dispose('native-cursor-dispose');
        this.listeners.clear();
        this.textureCache.clear();
        this.disposed = true;
    }
    setCamera(camera) {
        this.camera = camera;
    }
    // PASS69.271 — the native cursor/input path owns both VFX authorities.
    // The adapter only appropriates or releases session ownership.
    setVisible(visible) {
        // Compatibility bridge only. XR-native runtime callers should use the
        // explicit visual-state API so authored, minimal, and hidden remain one
        // authoritative state dimension.
        if (visible) {
            if (this.visualState === 'hidden')
                this.setVisualState('authored-mesh', 'legacy-visible-bridge');
            return;
        }
        this.setVisualState('hidden', 'legacy-visible-bridge');
    }
    setVisualVisible(visible) {
        this.setVisible(visible);
    }
    setVisualState(state, reason = 'visual-state') {
        if (!XR_NATIVE_CURSOR_VISUAL_PROFILES[state])
            return;
        if (this.visualState === state) {
            this.applyVisualProfile(false, reason);
            return;
        }
        this.visualState = state;
        if (state === 'authored-mesh' && this.ownershipActive)
            void this.ensureAuthoredCursorPrepared();
        this.applyVisualProfile(true, reason);
    }
    getVisualState() {
        return this.visualState;
    }
    isVisualVisible() {
        return this.visualState !== 'hidden';
    }
    getInteractionState() {
        return this.interactionState;
    }
    getDiagnostics() {
        return {
            ownershipActive: this.ownershipActive,
            visualState: this.visualState,
            interactionState: this.interactionState,
            cursorWorldSizeMeters: this.cursorWorldSize,
            authoredCursorWorldSizeMeters: this.authoredCursorWorldSize,
            authoredAssetId: this.authoredCursorAssetId,
            authoredReady: this.authoredCursorReady,
            authoredLoadFailed: this.authoredCursorLoadFailed,
            trail: this.trailAuthority.getSnapshot(),
            ripple: this.rippleAuthority.getSnapshot(),
            hasHitPoint: !!this.getActivePoint(),
            helperRootVisible: this.cursorRoot.visible,
            authoredVisible: this.authoredCursorPresentationRoot.visible,
            minimalVisible: this.reticleAssistRoot.visible,
            hoverGlass: { current: Number(this.cursorGlassCurrent.toFixed(4)), target: this.cursorGlassTarget },
            rippleField: this.waterRippleField?.getDiagnostics?.() ?? null,
        };
    }
    setOwnershipActive(active) {
        const next = !!active;
        if (this.ownershipActive === next)
            return;
        this.ownershipActive = next;
        this.trailAuthority.setSessionOwnershipActive(next, next ? 'native-cursor-ownership-active' : 'native-cursor-ownership-released');
        this.rippleAuthority.setSessionOwnershipActive(next, next ? 'native-cursor-ownership-active' : 'native-cursor-ownership-released');
        if (!next) {
            this.clearTransientState();
            return;
        }
        if (this.visualState === 'authored-mesh')
            void this.ensureAuthoredCursorPrepared();
        this.applyVisualProfile(true, 'ownership-active');
    }
    isOwnershipActive() {
        return this.ownershipActive;
    }
    acceptOwnershipForImmersive(options = {}) {
        this.ownershipActive = true;
        this.controllerRayBindingActive = options.bindLeftController !== false || options.bindRightController !== false;
        this.trailAuthority.setSessionOwnershipActive(true, 'immersive-native-ownership-accepted');
        this.rippleAuthority.setSessionOwnershipActive(true, 'immersive-native-ownership-accepted');
        const nextVisualState = options.visualState
            ?? (typeof options.visualVisible === 'boolean' ? (options.visualVisible ? 'authored-mesh' : 'hidden') : this.visualState);
        this.setVisualState(nextVisualState, 'immersive-ownership');
        if (typeof options.retroSkinEnabled === 'boolean')
            this.setSkinEnabled(options.retroSkinEnabled);
        if (nextVisualState === 'authored-mesh')
            void this.ensureAuthoredCursorPrepared();
    }
    acceptOwnershipForBrowserBridge(options = {}) {
        this.ownershipActive = true;
        this.controllerRayBindingActive = true;
        this.trailAuthority.setSessionOwnershipActive(true, 'browser-bridge-ownership-accepted');
        this.rippleAuthority.setSessionOwnershipActive(true, 'browser-bridge-ownership-accepted');
        const nextVisualState = options.visualState
            ?? (typeof options.visualVisible === 'boolean' ? (options.visualVisible ? 'minimal-native' : 'hidden') : 'minimal-native');
        this.setVisualState(nextVisualState, 'browser-bridge-ownership');
        if (typeof options.retroSkinEnabled === 'boolean')
            this.setSkinEnabled(options.retroSkinEnabled);
    }
    releaseOwnershipToBrowser() {
        this.ownershipActive = false;
        this.controllerRayBindingActive = false;
        this.trailAuthority.setSessionOwnershipActive(false, 'native-cursor-ownership-released-to-browser');
        this.rippleAuthority.setSessionOwnershipActive(false, 'native-cursor-ownership-released-to-browser');
        this.clearTransientState();
    }
    refreshControllerBindings() {
        this.controllerRayBindingActive = true;
    }
    setRetroSkinEnabled(enabled) {
        this.setSkinEnabled(enabled);
    }
    setSkinEnabled(enabled) {
        const next = !!enabled;
        if (this.skin.enabled === next)
            return;
        this.skin.enabled = next;
        // The legacy atlas remains a supported compatibility resource, but it is
        // never the authored-mesh presentation authority.
        this.retroAtlasPlayer?.setEnabled(next && !!this.skin.atlas);
        this.preloadCursorTextures();
        this.applyCursorTextureFrame();
        this.applyVisualProfile(true, 'legacy-skin-setting');
    }
    isSkinEnabled() {
        return !!this.skin.enabled;
    }
    setTrailPreferenceEnabled(enabled, reason = 'trail-preference') {
        const committed = this.trailAuthority.setPreferenceEnabled(enabled, reason);
        if (!committed)
            this.hasLastCursorPoint = false;
        return committed;
    }
    setTrailEnabled(enabled) {
        // Compatibility alias. This commits the preference only; active trail
        // presentation is resolved by XRNativeCursorTrailAuthority.
        this.setTrailPreferenceEnabled(enabled, 'legacy-set-trail-enabled');
    }
    setRipplePreferenceEnabled(enabled, reason = 'ripple-preference') {
        const committed = this.rippleAuthority.setPreferenceEnabled(enabled, reason);
        if (!committed)
            this.hasLastCursorPoint = false;
        return committed;
    }
    setInputRaycasterActive(active, reason = 'input-raycaster') {
        this.trailAuthority.setInputRaycasterActive(active, reason);
        this.rippleAuthority.setInputRaycasterActive(active, reason);
        if (!active)
            this.hasLastCursorPoint = false;
    }
    getTrailAuthorityDiagnostics() {
        return this.trailAuthority.getSnapshot();
    }
    getRippleAuthorityDiagnostics() {
        return this.rippleAuthority.getSnapshot();
    }
    clearVFX(reason = 'clear-vfx') {
        this.trailAuthority.clear(`${reason}:trail`);
        this.rippleAuthority.clear(`${reason}:ripple`);
        this.hasLastCursorPoint = false;
    }
    setRippleEnabled(enabled) {
        // Compatibility alias. This commits the preference only; active ripple
        // presentation is resolved by XRNativeCursorRippleAuthority.
        this.setRipplePreferenceEnabled(enabled, 'legacy-set-ripple-enabled');
    }
    publishTrailAuthorityState(snapshot) {
        try {
            if (typeof document !== 'undefined') {
                document.body.dataset.jamosXrCursorTrailSetting = snapshot.preferenceEnabled ? 'enabled' : 'disabled';
                document.body.dataset.jamosXrCursorTrailActive = snapshot.active ? 'active' : 'inactive';
                document.body.dataset.jamosXrCursorTrailOwnership = snapshot.sessionOwnershipActive ? 'owned' : 'released';
                document.body.dataset.jamosXrCursorTrailInput = snapshot.inputRaycasterActive ? 'active' : 'inactive';
            }
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('jamos:xr-native-cursor-trail-state', { detail: snapshot }));
            }
            globalThis.__JAMOS_XR_NATIVE_CURSOR_TRAIL_DIAGNOSTICS__ = snapshot;
        }
        catch { }
    }
    publishRippleAuthorityState(snapshot) {
        try {
            if (typeof document !== 'undefined') {
                document.body.dataset.jamosXrCursorRippleAvailable = snapshot.available ? 'available' : 'unavailable';
                document.body.dataset.jamosXrCursorRippleSetting = snapshot.preferenceEnabled ? 'enabled' : 'disabled';
                document.body.dataset.jamosXrCursorRippleActive = snapshot.active ? 'active' : 'inactive';
                document.body.dataset.jamosXrCursorRippleOwnership = snapshot.sessionOwnershipActive ? 'owned' : 'released';
                document.body.dataset.jamosXrCursorRippleInput = snapshot.inputRaycasterActive ? 'active' : 'inactive';
            }
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('jamos:xr-native-cursor-ripple-state', { detail: snapshot }));
            }
            globalThis.__JAMOS_XR_NATIVE_CURSOR_RIPPLE_DIAGNOSTICS__ = snapshot;
            globalThis.__JAMOS_XR_NATIVE_CURSOR_VFX_DIAGNOSTICS__ = {
                cursor: {
                    worldSizeMeters: this.cursorWorldSize,
                    authoredWorldSizeMeters: this.authoredCursorWorldSize,
                    interactionState: this.interactionState,
                    visualState: this.visualState,
                    hasHit: this.hitState.hasHit,
                },
                trail: this.trailAuthority.getSnapshot(),
                ripple: snapshot,
            };
        }
        catch { }
    }
    clearTransientState() {
        this.hitState = { hasHit: false, sourceKind: 'unknown', handedness: 'none' };
        this.interactionSignalMask = 0;
        this.interactionState = 'idle';
        this.currentFrameIndex = 0;
        this.frameAccumulatorSeconds = 0;
        this.entryGlowSeconds = 0;
        this.cooldownGlowSeconds = 0;
        this.hasLastCursorPoint = false;
        this.currentMode = 'arrow';
        this.lastAppliedInteractionState = null;
        // Preserve the authority target across temporary XR ownership pauses; the
        // dock owner releases it on section/session teardown. Restart the visible
        // fade from the normal cursor when ownership resumes.
        this.cursorGlassCurrent = 0;
        this.retroAtlasPlayer?.reset('arrow');
        this.clearProjectIconMagnifierTarget();
        this.applyCursorTextureFrame();
        this.applyInteractionProfile(true);
        this.applyCursorGlassVisualState();
        this.applyVisualProfile(true, 'clear-transient');
    }
    addSemanticListener(listener) {
        this.listeners.add(listener);
    }
    removeSemanticListener(listener) {
        this.listeners.delete(listener);
    }
    setRaycastHit(state) {
        if (!this.ownershipActive)
            return;
        this.hitState.hasHit = !!state.hasHit;
        this.hitState.point = state.point ?? null;
        this.hitState.normal = state.normal ?? null;
        this.hitState.uv = state.uv ?? null;
        this.hitState.target = state.target ?? null;
        this.hitState.sourceId = state.sourceId;
        this.hitState.sourceKind = state.sourceKind ?? 'unknown';
        this.hitState.handedness = state.handedness ?? 'none';
        this.hitState.surface = state.surface ?? null;
        this.commitCursorRootTransform();
        if (this.trailAuthority.isActive() || this.rippleAuthority.isActive())
            this.emitCursorWakeAndTrailIfMoved();
    }
    setHoverState(hovering) {
        this.commitInteractionSignal(INTERACTION_SIGNAL_HOVER, hovering);
    }
    setGrabState(grabbing) {
        this.commitInteractionSignal(INTERACTION_SIGNAL_GRABBED, grabbing);
    }
    setPressState(pressed) {
        this.commitInteractionSignal(INTERACTION_SIGNAL_PRESSED, pressed);
    }
    setProjectIconMagnifierRouteContext(route) {
        const normalized = String(route ?? '').trim().toLowerCase() || 'home';
        this.magnifierRouteContext = normalized;
        this.magnifierAllowedForCurrentRoute = normalized === 'projects' || normalized === 'project';
        if (!this.magnifierAllowedForCurrentRoute && this.magnifierTarget) {
            this.clearProjectIconMagnifierTarget(`route-not-projects:${normalized}`);
        }
    }
    setProjectIconMagnifierTarget(target) {
        if (!target) {
            this.magnifierTarget = null;
            this.currentMode = this.computeCursorMode(this.computeBaseState());
            this.applyVisualProfile(true, 'magnifier-cleared');
            return;
        }
        const hoverKind = target.hoverKind ?? 'project-icon';
        const allowedKind = hoverKind === 'project-icon' || hoverKind === 'dock-icon' || hoverKind === 'folder';
        if (!this.magnifierAllowedForCurrentRoute || !allowedKind) {
            this.lastMagnifierRejectedReason = !this.magnifierAllowedForCurrentRoute
                ? `route-not-projects:${this.magnifierRouteContext}`
                : `unsupported-target-kind:${String(hoverKind)}`;
            this.magnifierTarget = null;
            this.currentMode = this.computeCursorMode(this.computeBaseState());
            this.applyVisualProfile(true, 'magnifier-rejected');
            return;
        }
        this.lastMagnifierRejectedReason = '';
        this.magnifierTarget = target;
        this.syncMagnifierTexture(target.texture ?? null, target.zoom ?? this.magnifierConfig.defaultZoom);
        this.currentMode = this.computeCursorMode(this.computeBaseState());
        this.applyVisualProfile(true, 'magnifier-target');
    }
    clearProjectIconMagnifierTarget(reason = 'clear') {
        this.lastMagnifierRejectedReason = reason;
        this.setProjectIconMagnifierTarget(null);
    }
    getMagnifierDiagnostics() {
        return {
            routeContext: this.magnifierRouteContext,
            allowedForCurrentRoute: this.magnifierAllowedForCurrentRoute,
            targetActive: !!this.magnifierTarget,
            rootVisible: !!this.magnifierRoot.visible,
            currentMode: this.currentMode,
            rejectedReason: this.lastMagnifierRejectedReason,
            targetKind: this.magnifierTarget?.hoverKind ?? null,
            sourceKind: this.hitState.sourceKind ?? 'unknown',
            handedness: this.hitState.handedness ?? 'none',
        };
    }
    getMode() {
        return this.currentMode;
    }
    // Cursor transforms and interaction profiles are committed directly from the
    // existing XRInputRaycaster output path. The adapter frame loop only wakes
    // this presenter while a finite legacy animation, magnifier presentation, or
    // live ripple/trail sample actually requires aging.
    hasActiveWork() {
        if (this.disposed || !this.ownershipActive)
            return false;
        if (Math.abs(this.cursorGlassCurrent - this.cursorGlassTarget) > XR_NATIVE_CURSOR_GLASS_SETTLE_EPSILON)
            return true;
        if (this.visualState !== 'hidden' && !!this.magnifierTarget)
            return true;
        if (this.visualState === 'minimal-native' && this.skin.enabled
            && (this.interactionState === 'grabbed' || this.currentFrameIndex > 0 || this.entryGlowSeconds > 0 || this.cooldownGlowSeconds > 0))
            return true;
        if (this.trailAuthority.hasActivePoints())
            return true;
        if (this.rippleAuthority.hasActiveWork())
            return true;
        return false;
    }
    update(deltaSeconds, elapsedSeconds) {
        if (this.disposed || !this.ownershipActive)
            return;
        const delta = Math.max(0, deltaSeconds);
        const legacyAnimationActive = this.visualState === 'minimal-native'
            && this.skin.enabled
            && (this.interactionState === 'grabbed' || this.currentFrameIndex > 0 || this.entryGlowSeconds > 0 || this.cooldownGlowSeconds > 0);
        const magnifierActive = this.visualState !== 'hidden' && !!this.magnifierTarget;
        const trailAlive = this.trailAuthority.hasActivePoints();
        const ripplesAlive = this.rippleAuthority.hasActiveWork();
        const cursorGlassAnimating = Math.abs(this.cursorGlassCurrent - this.cursorGlassTarget) > XR_NATIVE_CURSOR_GLASS_SETTLE_EPSILON;
        if (cursorGlassAnimating) {
            this.updateCursorGlassEffect(delta);
        }
        if (legacyAnimationActive) {
            this.advanceGrabAnimation(delta);
            this.updateModeAndGlow(delta);
            this.updateRetroAtlasAnimation(delta);
        }
        if (magnifierActive) {
            const point = this.getActivePoint();
            if (point)
                this.updateMagnifierVisual(point, this.resolveHitNormal());
        }
        if (trailAlive) {
            this.trailAuthority.update(delta);
        }
        if (ripplesAlive) {
            this.rippleAuthority.update(delta, elapsedSeconds);
        }
    }
    emitSemantic(event) {
        const mode = event.cursorMode ?? this.currentMode;
        const domain = event.domain ?? this.domainForSemantic(event.semantic, mode);
        const center = event.center ?? (domain === 'surface'
            ? this.getActivePoint()
            : this.writeCursorEffectPoint(TMP_CURSOR_SEMANTIC_POSITION));
        const normal = event.normal ?? this.resolveHitNormal();
        const completeEvent = {
            domain,
            semantic: event.semantic,
            center,
            normal,
            uv: event.uv ?? this.hitState.uv ?? null,
            surface: event.surface ?? this.hitState.surface ?? null,
            target: event.target ?? this.hitState.target ?? null,
            sourceId: event.sourceId ?? this.hitState.sourceId ?? 'xr-cursor',
            shape: event.shape ?? this.magnifierTarget?.shape ?? 'circle',
            radius: event.radius,
            width: event.width,
            height: event.height,
            strength: event.strength,
            color: event.color,
            aspect: event.aspect,
            includeWorldEcho: event.includeWorldEcho,
            cursorMode: mode,
            sourceKind: event.sourceKind ?? this.hitState.sourceKind ?? 'unknown',
            handedness: event.handedness ?? this.hitState.handedness ?? 'none',
        };
        for (const listener of this.listeners) {
            listener(completeEvent);
        }
        if (!this.trailAuthority.isActive() && !this.rippleAuthority.isActive())
            return;
        if (this.rippleAuthority.isActive())
            this.rippleAuthority.emit(completeEvent);
        const trailCenter = domain === 'surface'
            ? this.writeCursorEffectPoint(TMP_CURSOR_SEMANTIC_POSITION)
            : center;
        if (this.trailAuthority.isActive() && trailCenter) {
            this.trailAuthority.pushSample({
                position: trailCenter,
                sourceId: completeEvent.sourceId,
                sourceKind: completeEvent.sourceKind,
                handedness: completeEvent.handedness,
                semantic: completeEvent.semantic,
                domain: completeEvent.domain,
                strength: completeEvent.strength ?? 1,
                force: true,
            });
        }
    }
    setupSceneGraph() {
        this.group.add(this.cursorRoot, this.reticleAssistRoot, this.magnifierRoot);
        this.cursorRoot.add(this.authoredCursorPresentationRoot, this.retroSkinRoot);
        this.authoredCursorPresentationRoot.add(this.authoredCursorModelRoot);
        this.retroSkinRoot.add(this.entryGlowPlane, this.cooldownGlowPlane, this.arrowPlane, this.handPlane);
        if (this.retroAtlasPlayer) {
            this.retroAtlasPlayer.group.name = 'XRNativeCursorRetroMouseAtlasFlipbook';
            this.retroSkinRoot.add(this.retroAtlasPlayer.group);
        }
        this.reticleAssistRoot.add(this.reticleRing);
        this.magnifierRoot.add(this.magnifierLens, this.magnifierBorder, this.magnifierGlare);
        this.arrowPlane.name = 'XRNativeCursorArrowSkin';
        this.handPlane.name = 'XRNativeCursorRetroHandSkin';
        this.entryGlowPlane.name = 'XRNativeCursorEntryGlow';
        this.cooldownGlowPlane.name = 'XRNativeCursorCooldownGlow';
        this.reticleRing.name = 'XRNativeCursorSurfaceReticle';
        this.magnifierLens.name = 'XRNativeProjectIconMagnifierLens';
        this.magnifierBorder.name = 'XRNativeProjectIconMagnifierBorder';
        this.magnifierGlare.name = 'XRNativeProjectIconMagnifierGlare';
        this.authoredCursorPresentationRoot.position.set(0, 0, this.normalOffsetMeters * 1.4);
        this.retroSkinRoot.position.set(0, 0, this.normalOffsetMeters * 1.4);
        this.arrowPlane.frustumCulled = false;
        this.handPlane.frustumCulled = false;
        if (this.retroAtlasPlayer)
            this.retroAtlasPlayer.group.visible = false;
        this.entryGlowPlane.frustumCulled = false;
        this.cooldownGlowPlane.frustumCulled = false;
        this.reticleRing.frustumCulled = false;
        this.magnifierRoot.visible = false;
        const unitsPerPx = this.cursorWorldSize / Math.max(1, this.skin.sizesPx.arrow);
        const anchorX = -this.apexOffsetPx.x * unitsPerPx;
        const anchorY = -this.apexOffsetPx.y * unitsPerPx;
        this.arrowPlane.position.set(anchorX, anchorY, 0);
        this.handPlane.position.set(anchorX, anchorY, 0.001);
        this.entryGlowPlane.position.set(anchorX, anchorY, -0.001);
        this.cooldownGlowPlane.position.set(anchorX, anchorY, -0.002);
        this.arrowPlane.scale.set(this.cursorWorldSize, this.cursorWorldSize, 1);
        this.handPlane.scale.set(this.cursorWorldSize, this.cursorWorldSize, 1);
        this.entryGlowPlane.scale.set(this.cursorWorldSize * 1.35, this.cursorWorldSize * 1.35, 1);
        this.cooldownGlowPlane.scale.set(this.cursorWorldSize * 1.35, this.cursorWorldSize * 1.35, 1);
        this.excludeObjectFromXRRaycast(this.group);
    }
    preloadCursorTextures() {
        if (!this.skin.enabled)
            return;
        if (this.usesAtlasSkin()) {
            this.retroAtlasPlayer?.preload();
            return;
        }
        this.getTexture(this.skin.assets.arrow);
        this.getTexture(this.skin.assets.handOpen);
        this.getTexture(this.skin.assets.handClosed);
        for (const path of this.skin.assets.grabSequence) {
            this.getTexture(path);
        }
    }
    getTexture(path) {
        if (!path)
            return null;
        if (this.textureCache.has(path))
            return this.textureCache.get(path) ?? null;
        try {
            const texture = this.textureLoader.load(path);
            texture.name = path;
            texture.colorSpace = THREE.SRGBColorSpace;
            texture.anisotropy = Math.max(texture.anisotropy ?? 1, 4);
            this.textureCache.set(path, texture);
            return texture;
        }
        catch {
            this.textureCache.set(path, null);
            return null;
        }
    }
    createRetroAtlasPlayer() {
        const atlas = this.skin.atlas;
        if (!atlas)
            return null;
        return new XRRetroMouseAtlasFlipbookPlayer({
            ...atlas,
            textureLoader: this.textureLoader,
            worldSize: atlas.worldSize ?? this.cursorWorldSize,
            apexOffsetPx: atlas.apexOffsetPx ?? this.apexOffsetPx,
            renderOrder: atlas.renderOrder ?? 1010,
            name: 'XRNativeCursorRetroMouseAtlasFlipbook',
        });
    }
    usesAtlasSkin() {
        return !!this.retroAtlasPlayer && this.skin.enabled && this.retroAtlasPlayer.isEnabled && this.retroAtlasPlayer.hasAtlasTexture;
    }
    advanceGrabAnimation(deltaSeconds) {
        const frameCount = this.skin.assets.grabSequence.length;
        if (frameCount <= 0)
            return;
        this.frameAccumulatorSeconds += deltaSeconds;
        const frameStepSeconds = Math.max(0.001, this.skin.animationSpeedMs / 1000);
        const grabbing = (this.interactionSignalMask & INTERACTION_SIGNAL_GRABBED) !== 0;
        while (this.frameAccumulatorSeconds >= frameStepSeconds) {
            this.frameAccumulatorSeconds -= frameStepSeconds;
            const previous = this.currentFrameIndex;
            this.currentFrameIndex = grabbing
                ? Math.min(frameCount - 1, this.currentFrameIndex + 1)
                : Math.max(0, this.currentFrameIndex - 1);
            if (previous > 0 && this.currentFrameIndex === 0 && !grabbing) {
                this.cooldownGlowSeconds = 1.5;
            }
        }
        this.applyCursorTextureFrame();
    }
    updateModeAndGlow(deltaSeconds) {
        const baseState = this.computeBaseState();
        if (this.lastBaseVisualState === 'arrow' && baseState === 'hover') {
            this.entryGlowSeconds = 2.0;
        }
        this.lastBaseVisualState = baseState;
        if (this.entryGlowSeconds > 0)
            this.entryGlowSeconds = Math.max(0, this.entryGlowSeconds - deltaSeconds);
        if (this.cooldownGlowSeconds > 0)
            this.cooldownGlowSeconds = Math.max(0, this.cooldownGlowSeconds - deltaSeconds);
        this.entryGlowMaterial.opacity = 0.48 * (this.entryGlowSeconds / 2.0);
        this.cooldownGlowMaterial.opacity = 0.5 * (this.cooldownGlowSeconds / 1.5);
        const nextMode = this.computeCursorMode(baseState);
        if (nextMode !== this.currentMode) {
            this.currentMode = nextMode;
            this.applyVisualProfile(true, 'legacy-mode-animation');
        }
    }
    computeBaseState() {
        if (this.currentFrameIndex > 0 || this.retroAtlasPlayer?.isGrabOrReleaseActive)
            return 'grab';
        return XR_NATIVE_CURSOR_BASE_STATE_BY_INTERACTION[this.interactionState];
    }
    computeCursorMode(baseState) {
        if (this.magnifierTarget && baseState !== 'grab') {
            const kind = this.magnifierTarget.hoverKind ?? 'project-icon';
            if (kind === 'dock-icon')
                return 'dock-icon-magnifier';
            if (kind === 'folder')
                return 'folder-magnifier';
            return 'project-icon-magnifier';
        }
        return baseState;
    }
    applyVisualProfile(force = false, reason = 'profile') {
        const profile = XR_NATIVE_CURSOR_VISUAL_PROFILES[this.visualState];
        const pointAvailable = !!this.getActivePoint();
        const magnifierMode = this.visualState !== 'hidden'
            && !!this.magnifierTarget
            && this.currentMode.endsWith('magnifier');
        const retroRequested = this.visualState === 'minimal-native' && this.skin.enabled;
        const authoredVisible = profile.authoredMesh
            && this.authoredCursorReady
            && pointAvailable
            && !magnifierMode;
        const minimalFallback = profile.authoredMesh && !this.authoredCursorReady;
        const minimalVisible = (profile.minimalNative || minimalFallback)
            && pointAvailable
            && this.hitState.hasHit
            && !magnifierMode
            && !retroRequested;
        const retroVisible = retroRequested && pointAvailable && !magnifierMode;
        const helperVisible = this.ownershipActive && profile.helperRoot && pointAvailable;
        const visualStateCode = this.visualState === 'authored-mesh' ? 0 : (this.visualState === 'minimal-native' ? 1 : 2);
        const profileKey = visualStateCode
            | (this.authoredCursorReady ? 1 << 2 : 0)
            | (this.authoredCursorLoadFailed ? 1 << 3 : 0)
            | (helperVisible ? 1 << 4 : 0)
            | (authoredVisible ? 1 << 5 : 0)
            | (minimalVisible ? 1 << 6 : 0)
            | (retroVisible ? 1 << 7 : 0)
            | (magnifierMode ? 1 << 8 : 0);
        if (!force && profileKey === this.lastAppliedVisualProfileKey)
            return;
        this.lastAppliedVisualProfileKey = profileKey;
        this.group.visible = helperVisible;
        this.cursorRoot.visible = helperVisible;
        this.authoredCursorPresentationRoot.visible = authoredVisible;
        this.reticleAssistRoot.visible = minimalVisible;
        this.retroSkinRoot.visible = retroVisible;
        this.magnifierRoot.visible = helperVisible && magnifierMode;
        const atlasActive = retroVisible && this.usesAtlasSkin();
        this.retroAtlasPlayer?.setVisible(atlasActive);
        this.arrowPlane.visible = retroVisible && !atlasActive;
        this.handPlane.visible = retroVisible
            && !atlasActive
            && (this.interactionState === 'hover' || this.interactionState === 'pressed' || this.interactionState === 'grabbed');
        if (this.authoredCursorInstance) {
            sharedJamOSXRAssetRegistry.setDormancy(this.authoredCursorInstance, authoredVisible ? 'visible-active' : 'loaded-hidden', reason);
        }
    }
    updateRetroAtlasAnimation(deltaSeconds) {
        if (!this.retroAtlasPlayer)
            return;
        const magnifierActive = this.currentMode.endsWith('magnifier');
        const visible = this.visualState === 'minimal-native'
            && this.skin.enabled
            && !magnifierActive
            && !!this.getActivePoint();
        this.retroAtlasPlayer.setCursorState({
            mode: this.currentMode,
            hovering: this.interactionState === 'hover',
            grabbing: this.interactionState === 'grabbed',
            pressed: this.interactionState === 'pressed',
            magnifierActive,
            visible,
        });
        this.retroAtlasPlayer.update(deltaSeconds);
    }
    lastAppliedCursorSkinKey = null;
    applyCursorTextureFrame() {
        if (this.usesAtlasSkin())
            return;
        const framePath = this.skin.assets.grabSequence[Math.min(this.currentFrameIndex, this.skin.assets.grabSequence.length - 1)] ?? this.skin.assets.handOpen;
        const skinKey = `${this.skin.id ?? 'skin'}:${this.skin.assets.arrow ?? ''}:${framePath ?? ''}`;
        if (skinKey === this.lastAppliedCursorSkinKey)
            return;
        const arrowTexture = this.getTexture(this.skin.assets.arrow) ?? null;
        const handTexture = this.getTexture(framePath) ?? null;
        this.lastAppliedCursorSkinKey = (arrowTexture && handTexture) ? skinKey : null;
        const arrowMapTopologyChanged = !!this.arrowMaterial.map !== !!arrowTexture;
        const handMapTopologyChanged = !!this.handMaterial.map !== !!handTexture;
        this.arrowMaterial.map = arrowTexture;
        this.handMaterial.map = handTexture;
        // PASS69.509 material invalidation firewall: swapping one non-null map
        // for another updates the sampler uniform without changing USE_MAP.
        // Recompile only for the null <-> texture topology transition.
        if (arrowMapTopologyChanged)
            this.arrowMaterial.needsUpdate = true;
        if (handMapTopologyChanged)
            this.handMaterial.needsUpdate = true;
    }
    commitCursorRootTransform() {
        const point = this.getActivePoint();
        if (!point) {
            this.group.visible = false;
            return;
        }
        const normal = this.resolveHitNormal();
        this.cursorRoot.position.copy(point);
        alignObjectToNormal(this.cursorRoot, normal);
        this.reticleAssistRoot.position.copy(point).addScaledVector(normal, this.normalOffsetMeters);
        alignObjectToNormal(this.reticleAssistRoot, normal);
        this.currentMode = this.computeCursorMode(this.computeBaseState());
        this.applyVisualProfile(false, 'hit-transform');
    }
    updateMagnifierVisual(fallbackPoint, fallbackNormal) {
        if (!this.magnifierTarget || !this.magnifierRoot.visible)
            return;
        const target = this.magnifierTarget;
        const shape = target.shape ?? 'circle';
        const center = target.worldCenter ?? fallbackPoint;
        const normal = writeSafeNormal(TMP_NORMAL, target.worldNormal ?? fallbackNormal, this.camera);
        const visualScale = target.visualScale ?? 1;
        const width = (shape === 'rounded-rect' ? target.worldWidth ?? this.magnifierConfig.defaultRoundedWidth : target.worldWidth ?? this.magnifierConfig.defaultCircleDiameter) * visualScale;
        const height = (shape === 'rounded-rect' ? target.worldHeight ?? this.magnifierConfig.defaultRoundedHeight : target.worldHeight ?? width) * visualScale;
        const radius = Math.max(width, height) * 0.5;
        this.magnifierRoot.position.copy(center).addScaledVector(normal, this.normalOffsetMeters * 1.7);
        alignObjectToNormal(this.magnifierRoot, normal);
        this.magnifierLens.scale.set(width, height, 1);
        this.magnifierGlare.scale.set(width * 0.92, height * 0.34, 1);
        this.magnifierGlare.position.set(0, height * 0.18, 0.002);
        this.magnifierGlareMaterial.opacity = this.magnifierConfig.glareOpacity;
        // Existing magnifier geometry remains dimension-keyed and is rebuilt only
        // when its target shape or size actually changes.
        const cornerRadius = target.cornerRadius ?? Math.min(width, height) * 0.18;
        const geometryKey = shape === 'rounded-rect'
            ? `rr:${width.toFixed(4)}:${height.toFixed(4)}:${cornerRadius.toFixed(4)}`
            : `c:${radius.toFixed(4)}`;
        if (geometryKey !== this.magnifierBorderGeometryKey) {
            this.magnifierBorderGeometryKey = geometryKey;
            const nextGeometry = shape === 'rounded-rect'
                ? roundedRectFrameGeometry(width, height, cornerRadius, this.magnifierConfig.borderThickness)
                : circleFrameGeometry(radius, this.magnifierConfig.borderThickness);
            this.magnifierBorder.geometry.dispose();
            this.magnifierBorder.geometry = nextGeometry;
            this.excludeObjectFromXRRaycast(this.magnifierBorder);
        }
    }
    magnifierBorderGeometryKey = '';
    commitInteractionSignal(signal, active) {
        if (!this.ownershipActive)
            return;
        const previousMask = this.interactionSignalMask;
        const nextMask = active ? (previousMask | signal) : (previousMask & ~signal);
        if (nextMask === previousMask)
            return;
        const hoverWasActive = (previousMask & INTERACTION_SIGNAL_HOVER) !== 0;
        const hoverIsActive = (nextMask & INTERACTION_SIGNAL_HOVER) !== 0;
        const pressWasActive = (previousMask & INTERACTION_SIGNAL_PRESSED) !== 0;
        const pressIsActive = (nextMask & INTERACTION_SIGNAL_PRESSED) !== 0;
        const grabWasActive = (previousMask & INTERACTION_SIGNAL_GRABBED) !== 0;
        const grabIsActive = (nextMask & INTERACTION_SIGNAL_GRABBED) !== 0;
        const previousInteractionState = this.interactionState;
        this.interactionSignalMask = nextMask;
        this.interactionState = XR_NATIVE_CURSOR_INTERACTION_STATE_BY_SIGNAL_MASK[nextMask] ?? 'idle';
        if (this.visualState === 'minimal-native' && this.skin.enabled
            && previousInteractionState === 'idle' && this.interactionState === 'hover') {
            this.entryGlowSeconds = 2;
        }
        this.currentMode = this.computeCursorMode(this.computeBaseState());
        this.applyInteractionProfile();
        this.applyVisualProfile(true, 'interaction-state');
        if (!hoverWasActive && hoverIsActive)
            this.emitSemanticForCurrentState('hover');
        if (!pressWasActive && pressIsActive)
            this.emitSemanticForCurrentState('press');
        if (pressWasActive && !pressIsActive)
            this.emitSemanticForCurrentState('release');
        if (!grabWasActive && grabIsActive)
            this.emitSemanticForCurrentState('grab');
        if (grabWasActive && !grabIsActive)
            this.emitSemanticForCurrentState('release');
    }
    applyInteractionProfile(force = false) {
        if (!force && this.lastAppliedInteractionState === this.interactionState)
            return;
        this.lastAppliedInteractionState = this.interactionState;
        const profile = XR_NATIVE_CURSOR_INTERACTION_PROFILES[this.interactionState];
        this.authoredCursorPresentationRoot.scale.setScalar(profile.scale);
        this.reticleBaseOpacity = profile.minimalOpacity;
        this.applyCursorGlassVisualState();
    }
    updateCursorGlassEffect(deltaSeconds) {
        const speed = this.cursorGlassTarget > this.cursorGlassCurrent
            ? XR_NATIVE_CURSOR_GLASS_ENTER_SPEED
            : XR_NATIVE_CURSOR_GLASS_EXIT_SPEED;
        const alpha = 1 - Math.exp(-speed * Math.max(0, deltaSeconds));
        this.cursorGlassCurrent = THREE.MathUtils.lerp(this.cursorGlassCurrent, this.cursorGlassTarget, alpha);
        if (Math.abs(this.cursorGlassCurrent - this.cursorGlassTarget) <= XR_NATIVE_CURSOR_GLASS_SETTLE_EPSILON) {
            this.cursorGlassCurrent = this.cursorGlassTarget;
        }
        this.applyCursorGlassVisualState();
    }
    captureCursorGlassMaterialBindings(root) {
        this.cursorGlassMaterialBindings.length = 0;
        root.traverse((object) => {
            const mesh = object;
            if (!mesh.isMesh || !mesh.material)
                return;
            const original = mesh.material;
            const source = Array.isArray(original) ? original : [original];
            const cloned = source.map((material) => material.clone());
            mesh.material = Array.isArray(original) ? cloned : cloned[0];
            const role = /outer|ring|outline|border|stroke/i.test(object.name)
                ? 'outline'
                : 'fill';
            for (const material of cloned) {
                material.transparent = true;
                material.depthWrite = false;
                material.toneMapped = false;
                const baseOpacity = Number.isFinite(material.opacity) ? material.opacity : 1;
                material.userData.jamosXRNativeCursorGlassRole = role;
                material.userData.jamosXRNativeCursorGlassBaseOpacity = baseOpacity;
                this.cursorGlassMaterialBindings.push({ material, role, baseOpacity });
            }
        });
        this.applyCursorGlassVisualState();
    }
    applyCursorGlassVisualState() {
        const blend = THREE.MathUtils.smoothstep(this.cursorGlassCurrent, 0, 1);
        for (const binding of this.cursorGlassMaterialBindings) {
            const factor = binding.role === 'outline'
                ? XR_NATIVE_CURSOR_GLASS_OUTLINE_OPACITY_FACTOR
                : XR_NATIVE_CURSOR_GLASS_FILL_OPACITY_FACTOR;
            binding.material.opacity = binding.baseOpacity * THREE.MathUtils.lerp(1, factor, blend);
            binding.material.userData.jamosXRNativeCursorGlassBlend = Number(blend.toFixed(4));
        }
        this.arrowMaterial.opacity = THREE.MathUtils.lerp(1, 0.10, blend);
        this.handMaterial.opacity = THREE.MathUtils.lerp(1, 0.10, blend);
        this.reticleMaterial.opacity = this.reticleBaseOpacity
            * THREE.MathUtils.lerp(1, XR_NATIVE_CURSOR_GLASS_OUTLINE_OPACITY_FACTOR, blend);
        this.group.userData.jamosXRNativeCursorGlassBlend = Number(blend.toFixed(4));
        this.group.userData.jamosXRNativeCursorGlassActive = this.cursorGlassTarget > 0.5;
    }
    async ensureAuthoredCursorPrepared() {
        if (this.disposed || this.authoredCursorReady || this.authoredCursorLoadFailed)
            return;
        if (this.authoredCursorLoadPromise)
            return this.authoredCursorLoadPromise;
        this.authoredCursorLoadPromise = (async () => {
            const prototype = await sharedJamOSXRAssetRegistry.ensure(this.authoredCursorAssetId);
            if (this.disposed)
                return;
            if (!prototype) {
                this.authoredCursorLoadFailed = true;
                this.applyVisualProfile(true, 'authored-cursor-load-failed');
                return;
            }
            const instance = sharedJamOSXRAssetRegistry.createInstance(this.authoredCursorAssetId, {
                name: 'XRNativeMeshCursorAuthoredInstance',
                preservePrototypeScale: true,
                renderOrder: 1014,
            });
            if (!instance) {
                this.authoredCursorLoadFailed = true;
                this.applyVisualProfile(true, 'authored-cursor-instance-failed');
                return;
            }
            if (this.disposed) {
                sharedJamOSXRAssetRegistry.releaseInstance(instance);
                return;
            }
            this.prepareAuthoredCursorInstance(instance);
        })().finally(() => {
            this.authoredCursorLoadPromise = null;
        });
        return this.authoredCursorLoadPromise;
    }
    prepareAuthoredCursorInstance(instance) {
        this.excludeObjectFromXRRaycast(instance);
        this.captureCursorGlassMaterialBindings(instance);
        instance.visible = true;
        instance.updateMatrixWorld(true);
        const certifiedLocalBounds = sharedJamOSXRAssetRegistry.getCertifiedLocalBounds(this.authoredCursorAssetId);
        const certifiedBounds = boxFromCertifiedLocalBounds(certifiedLocalBounds);
        let bounds = certifiedBounds
            ? certifiedBounds.clone().applyMatrix4(instance.matrixWorld)
            : new THREE.Box3().setFromObject(instance);
        const boundsSource = certifiedBounds ? 'build-time-bounds-atlas' : 'runtime-setFromObject';
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        bounds.getSize(size);
        const authoredSpan = Math.max(size.x, size.y);
        if (bounds.isEmpty() || !Number.isFinite(authoredSpan) || authoredSpan <= 0.000001) {
            sharedJamOSXRAssetRegistry.releaseInstance(instance);
            this.authoredCursorLoadFailed = true;
            this.applyVisualProfile(true, 'authored-cursor-invalid-bounds');
            return;
        }
        const normalizationScale = this.authoredCursorWorldSize / authoredSpan;
        instance.scale.multiplyScalar(normalizationScale);
        instance.updateMatrixWorld(true);
        bounds = certifiedBounds
            ? certifiedBounds.clone().applyMatrix4(instance.matrixWorld)
            : bounds.setFromObject(instance);
        bounds.getCenter(center);
        instance.position.sub(center);
        instance.userData.jamosXRNativeCursorBoundsSource = boundsSource;
        instance.updateMatrixWorld(true);
        this.authoredCursorModelRoot.clear();
        this.authoredCursorModelRoot.add(instance);
        this.authoredCursorInstance = instance;
        this.authoredCursorReady = true;
        this.authoredCursorLoadFailed = false;
        sharedJamOSXRAssetRegistry.setDormancy(instance, 'loaded-hidden', 'authored-cursor-prepared');
        this.applyInteractionProfile(true);
        this.applyVisualProfile(true, 'authored-cursor-ready');
    }
    excludeObjectFromXRRaycast(root) {
        root.traverse((object) => {
            object.userData = {
                ...(object.userData ?? {}),
                ignoreXRRaycast: true,
                jamosXRInputActive: false,
                jamosXRNativeCursorVisual: true,
            };
            object.layers.set(0);
            const mesh = object;
            if (!mesh.isMesh)
                return;
            mesh.raycast = ignoreXRNativeCursorRaycast;
            mesh.frustumCulled = false;
            mesh.castShadow = false;
            mesh.receiveShadow = false;
            const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const material of materials) {
                if (!material)
                    continue;
                if (material.toneMapped !== false) {
                    material.toneMapped = false;
                    material.needsUpdate = true;
                }
            }
            mesh.userData.jamosXRExposureIndependent = true;
        });
    }
    emitCursorWakeAndTrailIfMoved() {
        if (!this.trailAuthority.isActive() && !this.rippleAuthority.isActive())
            return;
        const effectPoint = this.writeCursorEffectPoint(TMP_CURSOR_WORLD_POSITION);
        if (!effectPoint)
            return;
        const shouldPush = !this.hasLastCursorPoint
            || this.lastCursorPoint.distanceTo(effectPoint) >= this.wakeMinDistanceMeters;
        if (!shouldPush)
            return;
        const sourceId = this.hitState.sourceId ?? 'xr-cursor';
        const profile = XR_NATIVE_CURSOR_MOTION_EFFECT_PROFILES[this.interactionState];
        const normal = this.resolveHitNormal();
        if (this.trailAuthority.isActive()) {
            this.trailAuthority.pushSample({
                position: effectPoint,
                sourceId,
                sourceKind: this.hitState.sourceKind ?? 'unknown',
                handedness: this.hitState.handedness ?? 'none',
                semantic: profile.semantic,
                domain: 'cursor-wake',
                strength: profile.trailStrength,
            });
        }
        if (this.rippleAuthority.isActive()) {
            this.rippleAuthority.emit({
                domain: 'cursor-wake',
                semantic: profile.semantic,
                center: effectPoint,
                normal,
                sourceId,
                strength: profile.rippleStrength,
                radius: profile.rippleRadius,
            });
        }
        this.lastCursorPoint.copy(effectPoint);
        this.hasLastCursorPoint = true;
    }
    emitSemanticForCurrentState(semantic) {
        const mode = this.currentMode;
        const point = this.getActivePoint();
        if (!point)
            return;
        if (mode.endsWith('magnifier') && this.magnifierTarget) {
            const shape = this.magnifierTarget.shape ?? 'circle';
            const width = shape === 'rounded-rect' ? this.magnifierTarget.worldWidth ?? this.magnifierConfig.defaultRoundedWidth : this.magnifierTarget.worldWidth ?? this.magnifierConfig.defaultCircleDiameter;
            const height = shape === 'rounded-rect' ? this.magnifierTarget.worldHeight ?? this.magnifierConfig.defaultRoundedHeight : this.magnifierTarget.worldHeight ?? width;
            this.emitSemantic({
                domain: 'magnifier-rim',
                semantic,
                center: this.magnifierTarget.worldCenter ?? point,
                normal: this.magnifierTarget.worldNormal ?? this.hitState.normal ?? null,
                shape,
                radius: Math.max(width, height) * 0.5,
                width,
                height,
                strength: semantic === 'grab' ? 1.2 : 1,
            });
            return;
        }
        if (this.hitState.hasHit && this.hitState.surface && this.hitState.uv) {
            this.emitSemantic({
                domain: 'surface',
                semantic,
                center: point,
                normal: this.hitState.normal ?? null,
                uv: this.hitState.uv,
                surface: this.hitState.surface,
                includeWorldEcho: semantic === 'press' || semantic === 'grab',
            });
            return;
        }
        const burstProfile = XR_NATIVE_CURSOR_SEMANTIC_BURST_PROFILES[semantic];
        this.emitSemantic({
            domain: this.hitState.hasHit ? 'world' : 'empty-space',
            semantic,
            normal: this.hitState.normal ?? null,
            radius: burstProfile?.radius,
            strength: burstProfile?.strength ?? (semantic === 'grab' ? 1.25 : 1),
        });
    }
    writeCursorEffectPoint(out) {
        const point = this.getActivePoint();
        if (!point)
            return null;
        return out.copy(point).addScaledVector(this.resolveHitNormal(), this.normalOffsetMeters * 1.4);
    }
    domainForSemantic(semantic, mode) {
        if (mode.endsWith('magnifier'))
            return 'magnifier-rim';
        if (this.hitState.surface && this.hitState.uv)
            return 'surface';
        if (!this.hitState.hasHit && (semantic === 'hover' || semantic === 'drag'))
            return 'empty-space';
        return this.hitState.hasHit ? 'world' : 'empty-space';
    }
    getActivePoint() {
        // The raycaster owns this vector and updates it only through the existing
        // hit-delivery path. Cursor presentation never mutates it.
        return this.hitState.point ?? null;
    }
    resolveHitNormal() {
        return writeSafeNormal(TMP_NORMAL, this.hitState.normal, this.camera);
    }
    syncMagnifierTexture(texture, zoom) {
        if (texture === this.lensSourceTexture)
            return;
        this.disposeLensClone();
        this.lensSourceTexture = texture;
        if (!texture) {
            this.magnifierLensMaterial.map = null;
            this.magnifierLensMaterial.color.set(0x071822);
            this.magnifierLensMaterial.needsUpdate = true;
            return;
        }
        const clone = texture.clone();
        clone.needsUpdate = true;
        clone.center.set(0.5, 0.5);
        const safeZoom = Math.max(1, zoom);
        clone.repeat.set(1 / safeZoom, 1 / safeZoom);
        clone.offset.set(0.5 - 0.5 / safeZoom, 0.5 - 0.5 / safeZoom);
        this.lensTextureClone = clone;
        this.magnifierLensMaterial.map = clone;
        this.magnifierLensMaterial.color.set(0xffffff);
        this.magnifierLensMaterial.needsUpdate = true;
    }
    disposeLensClone() {
        if (this.lensTextureClone) {
            this.lensTextureClone.dispose();
            this.lensTextureClone = null;
        }
        this.lensSourceTexture = null;
    }
}
