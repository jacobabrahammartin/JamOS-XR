import * as THREE from 'three';
import {
    attachXRInteractionTarget,
    detachXRInteractionTarget,
    notifyXRInteractionTargetStateChanged,
    XR_INTERACTION_LAYER,
} from '../../XRInteractionTargets.js';
import {
    SPATIAL_KEYBOARD_LAYER,
    SPATIAL_KEYBOARD_SHIFT,
    SPATIAL_KEYBOARD_MAX_KEYS,
    SPATIAL_KEYBOARD_METRICS,
    getSpatialCardRailKeyboardRows,
} from '../spatial-keyboard/SpatialCardRailKeyboardLayout.js';
import {
    SPATIAL_KEYBOARD_CURVE_MODE,
    resolveSpatialKeyboardArcPose,
} from '../spatial-keyboard/SpatialCardRailKeyboardArc.js';
import {
    SPATIAL_KEYBOARD_THEME,
    SPATIAL_KEYBOARD_THEMES,
} from '../spatial-keyboard/SpatialCardRailKeyboardTheme.js';
import {
    loadSpatialCardRailKeyboardThemeAuthoredSet,
} from '../spatial-keyboard/SpatialCardRailKeyboardThemeAuthoredGLB.js';
import { sharedXRAccessibilitySessionAuthority } from '../XRAccessibilitySessionAuthority.js';

export const XR_TEXT_INPUT_KEYBOARD_LIFECYCLE = Object.freeze({
    HIDDEN: 'hidden',
    EMERGING: 'emerging',
    OPEN: 'open',
    DISMISSING: 'dismissing',
});

const KEY_STATE = Object.freeze({ IDLE: 0, HOVER: 1, PRESSED: 2 });
const THEME_CONTROL_STATE = Object.freeze({ IDLE: 0, HOVER: 1, PRESSED: 2 });
const LABEL_ATLAS_COLUMNS = 8;
const LABEL_ATLAS_ROWS = 8;
const DEFAULT_EMERGE_MS = 220;
const DEFAULT_DISMISS_MS = 180;
const EPSILON_SCALE = 0.001;

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}

function easeOutCubic(value) {
    const t = clamp01(value);
    return 1 - Math.pow(1 - t, 3);
}

function easeInCubic(value) {
    const t = clamp01(value);
    return t * t * t;
}

function makeRoundedRectShape(width, height, radius) {
    const hw = width * 0.5;
    const hh = height * 0.5;
    const r = Math.max(0, Math.min(radius, hw, hh));
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    shape.closePath();
    return shape;
}

function makeTransparentHit(width, height, name, groupId) {
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
            depthTest: false,
            side: THREE.DoubleSide,
        }),
    );
    mesh.name = name;
    mesh.layers.set(XR_INTERACTION_LAYER);
    mesh.userData.jamosXRInteractionGroupId = groupId;
    mesh.userData.jamosXRHitProxy = true;
    mesh.userData.jamosXRInputOnlyHitTarget = true;
    mesh.userData.jamosXRNoRenderedPixels = true;
    return mesh;
}

function disposeObjectTree(root) {
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    root?.traverse?.((object) => {
        if (object?.geometry)
            geometries.add(object.geometry);
        const values = Array.isArray(object?.material) ? object.material : object?.material ? [object.material] : [];
        for (const material of values) {
            if (!material)
                continue;
            materials.add(material);
            if (material.map?.isTexture)
                textures.add(material.map);
            if (material.uniforms?.labelMap?.value?.isTexture)
                textures.add(material.uniforms.labelMap.value);
        }
    });
    geometries.forEach((geometry) => { try { geometry.dispose?.(); } catch { } });
    materials.forEach((material) => { try { material.dispose?.(); } catch { } });
    textures.forEach((texture) => { try { texture.dispose?.(); } catch { } });
}

/**
 * PASS69.480 reusable JamOS XR text-entry keyboard.
 *
 * This intentionally reuses the proven Spatial Card Rail key geometry/layout/
 * palette language without importing Search, voice, rail scaling, or workspace-height
 * ownership. PASS69.483 restores the proven authored Spatial keyboard sun/moon
 * theme controls while keeping this keyboard's theme state independent. Each instance owns its own value/focus/layer/
 * shift/hover/press/lifecycle state and edits only the active target contract.
 */
export class XRTextInputKeyboard extends THREE.Group {
    constructor(options = {}) {
        super();
        this.instanceId = String(options.instanceId || 'xr-text-input');
        this.name = `XRTextInputKeyboard:${this.instanceId}`;
        this.renderOrder = 860;
        this.requestFiniteFrameWork = options.requestFiniteFrameWork ?? (() => {});
        this.pulse = options.pulse ?? (() => {});
        this.enabled = options.enabled !== false;
        this.themeName = options.theme === SPATIAL_KEYBOARD_THEME.DARK
            ? SPATIAL_KEYBOARD_THEME.DARK
            : SPATIAL_KEYBOARD_THEME.LIGHT;
        this.accessibilityActive = sharedXRAccessibilitySessionAuthority.isActive();
        this.unsubscribeAccessibility = sharedXRAccessibilitySessionAuthority.subscribe((state) => {
            this.setAccessibilityActive(state?.kind === 'active');
        });
        this.lifecycle = XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.HIDDEN;
        this.transition = null;
        this.disposed = false;
        this.layer = SPATIAL_KEYBOARD_LAYER.LETTERS;
        this.shiftState = SPATIAL_KEYBOARD_SHIFT.OFF;
        this.curveMode = SPATIAL_KEYBOARD_CURVE_MODE.CONVEX;
        this.curvature = 1;
        this.activeTarget = null;
        this.value = '';
        this.maxLength = 256;
        this.inputMode = 'text';
        this.multiline = false;
        this.keyCount = 0;
        this.keyStates = new Uint8Array(SPATIAL_KEYBOARD_MAX_KEYS);
        this.themeControlStates = new Uint8Array(2);
        this.themeAuthoredLoadState = 'idle';
        this.themeAuthoredLoadPromise = null;
        this.authoredThemeSet = null;
        this.authoredThemeBaseScales = null;
        this.interactionGroupId = `xr-text-input-keyboard:${this.instanceId}:targets`;
        this.positionHelper = new THREE.Vector3();
        this.quaternionHelper = new THREE.Quaternion();
        this.scaleHelper = new THREE.Vector3();
        this.matrixHelper = new THREE.Matrix4();
        this.glowMatrixHelper = new THREE.Matrix4();
        this.labelMatrixHelper = new THREE.Matrix4();
        this.colorScratch = new THREE.Color();
        this.keyRuntimes = Array.from({ length: SPATIAL_KEYBOARD_MAX_KEYS }, (_, index) => ({
            index,
            definition: null,
            linearX: 0,
            baseY: 0,
            width: 0,
            enabled: false,
            hitTarget: null,
        }));

        this.keyboardRoot = new THREE.Group();
        this.keyboardRoot.name = `XRTextInputKeyboardRoot:${this.instanceId}`;
        this.keyboardVisualRoot = new THREE.Group();
        this.keyboardVisualRoot.name = `XRTextInputKeyboardVisualRoot:${this.instanceId}`;
        this.keyboardHitsRoot = new THREE.Group();
        this.keyboardHitsRoot.name = `XRTextInputKeyboardHitsRoot:${this.instanceId}`;
        this.keyboardVisualRoot.rotation.x = SPATIAL_KEYBOARD_METRICS.keyboardPitchRadians;
        this.keyboardHitsRoot.rotation.x = SPATIAL_KEYBOARD_METRICS.keyboardPitchRadians;
        this.keyboardRoot.add(this.keyboardVisualRoot, this.keyboardHitsRoot);

        // PASS69.483: reuse the exact authored Spatial Card Rail keyboard
        // sun/moon/pill asset set, but keep theme state local to this reusable
        // keyboard instance. Theme controls are not children of the pitched deck.
        this.themeRoot = new THREE.Group();
        this.themeRoot.name = `XRTextInputKeyboardThemeRoot:${this.instanceId}`;
        this.themeRoot.position.set(
            0,
            SPATIAL_KEYBOARD_METRICS.themeY - SPATIAL_KEYBOARD_METRICS.keyboardFinalY,
            SPATIAL_KEYBOARD_METRICS.themeZ - SPATIAL_KEYBOARD_METRICS.keyboardFinalZ,
        );
        this.themeHitsRoot = new THREE.Group();
        this.themeHitsRoot.name = `XRTextInputKeyboardThemeHitsRoot:${this.instanceId}`;
        this.themeRoot.add(this.themeHitsRoot);
        this.keyboardRoot.add(this.themeRoot);
        this.add(this.keyboardRoot);

        this.createKeyboardDeck();
        this.createKeyMeshes();
        this.createThemeToggle();
        this.createHitTargets();
        this.createForegroundBlocker();
        this.registerInteractionTargets();
        this.rebuildLayout();
        this.applyThemePalette();
        this.updateThemeToggleVisuals();
        this.setPresentationScale(EPSILON_SCALE);
        this.setInteractionVisibility(false);
        this.visible = false;
        this.userData.jamosXRVisualOwner = 'XRTextInputKeyboard';
        this.userData.jamosXRLogicOwner = 'XRTextInputKeyboard';
        this.userData.jamosXRSemanticRole = 'reusable-xr-text-input-keyboard';
        this.userData.jamosXRKeyboardInstanceId = this.instanceId;
        this.userData.jamosXRTheme = this.themeName;
    }

    mount(anchor) {
        if (!anchor?.isObject3D)
            return false;
        if (this.parent !== anchor)
            anchor.add(this);
        return true;
    }

    focus(target = {}) {
        if (this.disposed || !this.enabled)
            return false;
        const id = String(target.id || '').trim();
        if (!id)
            return false;
        this.activeTarget = {
            id,
            value: String(target.value ?? ''),
            multiline: target.multiline === true,
            inputMode: String(target.inputMode || 'text'),
            maxLength: Math.max(1, Math.round(Number(target.maxLength) || 256)),
            onInput: typeof target.onInput === 'function' ? target.onInput : () => {},
            onSubmit: typeof target.onSubmit === 'function' ? target.onSubmit : () => {},
            onBlur: typeof target.onBlur === 'function' ? target.onBlur : () => {},
        };
        this.value = this.activeTarget.value.slice(0, this.activeTarget.maxLength);
        this.maxLength = this.activeTarget.maxLength;
        this.multiline = this.activeTarget.multiline;
        this.inputMode = this.activeTarget.inputMode;
        this.shiftState = SPATIAL_KEYBOARD_SHIFT.OFF;
        this.layer = SPATIAL_KEYBOARD_LAYER.LETTERS;
        this.rebuildLayout();
        this.open();
        return true;
    }

    blur({ close = true, reason = 'keyboard-blur' } = {}) {
        const target = this.activeTarget;
        this.activeTarget = null;
        try { target?.onBlur?.({ reason, value: this.value }); } catch { }
        if (close)
            this.close(reason);
        return !!target;
    }

    open() {
        if (this.disposed || !this.enabled)
            return false;
        if (this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN || this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.EMERGING) {
            this.setInteractionVisibility(this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN);
            return true;
        }
        this.visible = true;
        this.setInteractionVisibility(false);
        const now = performance.now();
        this.transition = {
            kind: 'emerge',
            startedAtMs: now,
            durationMs: DEFAULT_EMERGE_MS,
            fromScale: Math.max(EPSILON_SCALE, Number(this.scale.x) || EPSILON_SCALE),
            toScale: 1,
        };
        this.lifecycle = XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.EMERGING;
        this.requestFiniteFrameWork(`xr-text-input-keyboard:${this.instanceId}:emerge`);
        return true;
    }

    close(reason = 'keyboard-close') {
        if (this.disposed || this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.HIDDEN)
            return false;
        this.setInteractionVisibility(false);
        const now = performance.now();
        this.transition = {
            kind: 'dismiss',
            startedAtMs: now,
            durationMs: DEFAULT_DISMISS_MS,
            fromScale: Math.max(EPSILON_SCALE, Number(this.scale.x) || 1),
            toScale: EPSILON_SCALE,
            reason,
        };
        this.lifecycle = XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.DISMISSING;
        this.requestFiniteFrameWork(`xr-text-input-keyboard:${this.instanceId}:dismiss`);
        return true;
    }

    forceHide(reason = 'keyboard-force-hide') {
        this.transition = null;
        this.lifecycle = XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.HIDDEN;
        this.setInteractionVisibility(false);
        this.setPresentationScale(EPSILON_SCALE);
        this.visible = false;
        this.userData.jamosXRKeyboardLastHideReason = reason;
    }

    setEnabled(enabled) {
        this.enabled = enabled === true;
        if (!this.enabled)
            this.blur({ close: false, reason: 'keyboard-disabled' });
        if (!this.enabled)
            this.forceHide('keyboard-disabled');
        return this.enabled;
    }

    setVisible(visible) {
        return visible ? this.open() : this.close('set-visible-false');
    }

    setLayout(layout) {
        if (layout === 'symbols')
            this.layer = SPATIAL_KEYBOARD_LAYER.SYMBOLS;
        else
            this.layer = SPATIAL_KEYBOARD_LAYER.LETTERS;
        this.shiftState = SPATIAL_KEYBOARD_SHIFT.OFF;
        this.rebuildLayout();
        return this.layer;
    }

    setValue(value, { emit = false } = {}) {
        this.value = String(value ?? '').slice(0, this.maxLength);
        if (this.activeTarget)
            this.activeTarget.value = this.value;
        if (emit)
            this.emitInput('set-value');
        return this.value;
    }

    getValue() {
        return this.value;
    }

    update(nowInput = performance.now()) {
        if (!this.transition)
            return false;
        const now = Number(nowInput) || performance.now();
        const progress = clamp01((now - this.transition.startedAtMs) / Math.max(1, this.transition.durationMs));
        if (this.transition.kind === 'emerge') {
            const eased = easeOutCubic(progress);
            this.setPresentationScale(THREE.MathUtils.lerp(this.transition.fromScale, this.transition.toScale, eased));
            if (progress >= 1) {
                this.transition = null;
                this.lifecycle = XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN;
                this.setPresentationScale(1);
                this.setInteractionVisibility(true);
            }
        }
        else {
            const eased = easeInCubic(progress);
            this.setPresentationScale(THREE.MathUtils.lerp(this.transition.fromScale, this.transition.toScale, eased));
            if (progress >= 1)
                this.forceHide(this.transition?.reason || 'dismiss-complete');
        }
        if (this.transition)
            this.requestFiniteFrameWork(`xr-text-input-keyboard:${this.instanceId}:${this.transition.kind}`);
        return true;
    }

    hasActiveFrameWork() {
        return this.transition !== null;
    }

    setPresentationScale(value) {
        const scale = Math.max(EPSILON_SCALE, Number(value) || EPSILON_SCALE);
        this.scale.setScalar(scale);
    }

    createKeyboardDeck() {
        const shape = makeRoundedRectShape(
            SPATIAL_KEYBOARD_METRICS.deckWidth,
            SPATIAL_KEYBOARD_METRICS.deckHeight,
            SPATIAL_KEYBOARD_METRICS.deckCornerRadius,
        );
        const geometry = new THREE.ShapeGeometry(shape, 12);
        this.deckBasePositions = new Float32Array(geometry.attributes.position.array);
        this.keyboardDeck = new THREE.Mesh(
            geometry,
            new THREE.MeshBasicMaterial({
                color: SPATIAL_KEYBOARD_THEMES[this.themeName].deckFill,
                transparent: true,
                opacity: SPATIAL_KEYBOARD_THEMES[this.themeName].deckOpacity,
                depthWrite: true,
                depthTest: true,
                side: THREE.FrontSide,
                toneMapped: false,
                fog: false,
            }),
        );
        this.keyboardDeck.name = `XRTextInputKeyboardDeck:${this.instanceId}`;
        this.keyboardDeck.renderOrder = 858;
        this.keyboardVisualRoot.add(this.keyboardDeck);
        const outlinePoints = shape.getSpacedPoints(96).map((point) => new THREE.Vector3(point.x, point.y, 0));
        const outlineGeometry = new THREE.BufferGeometry().setFromPoints(outlinePoints);
        this.deckBorderBasePositions = new Float32Array(outlineGeometry.attributes.position.array);
        this.keyboardDeckBorder = new THREE.LineLoop(
            outlineGeometry,
            new THREE.LineBasicMaterial({
                color: SPATIAL_KEYBOARD_THEMES[this.themeName].deckEdge,
                transparent: true,
                opacity: 0.72,
                depthWrite: false,
                depthTest: true,
                toneMapped: false,
            }),
        );
        this.keyboardDeckBorder.name = `XRTextInputKeyboardDeckBorder:${this.instanceId}`;
        this.keyboardDeckBorder.renderOrder = 859;
        this.keyboardVisualRoot.add(this.keyboardDeckBorder);
        this.updateKeyboardDeckGeometry();
    }

    updateKeyboardDeckGeometry() {
        const position = this.keyboardDeck.geometry.attributes.position;
        for (let i = 0; i < position.count; i += 1) {
            const x = this.deckBasePositions[i * 3];
            const y = this.deckBasePositions[i * 3 + 1];
            resolveSpatialKeyboardArcPose({
                linearX: x,
                baseY: y,
                zBias: SPATIAL_KEYBOARD_METRICS.deckBackZ,
                curvature: this.curvature,
                radius: SPATIAL_KEYBOARD_METRICS.curveRadius,
                mode: this.curveMode,
                outPosition: this.positionHelper,
                outQuaternion: this.quaternionHelper,
            });
            position.setXYZ(i, this.positionHelper.x, this.positionHelper.y, this.positionHelper.z);
        }
        position.needsUpdate = true;
        this.keyboardDeck.geometry.computeVertexNormals();
        const borderPosition = this.keyboardDeckBorder.geometry.attributes.position;
        for (let i = 0; i < borderPosition.count; i += 1) {
            const x = this.deckBorderBasePositions[i * 3];
            const y = this.deckBorderBasePositions[i * 3 + 1];
            resolveSpatialKeyboardArcPose({
                linearX: x,
                baseY: y,
                zBias: SPATIAL_KEYBOARD_METRICS.deckEdgeZ,
                curvature: this.curvature,
                radius: SPATIAL_KEYBOARD_METRICS.curveRadius,
                mode: this.curveMode,
                outPosition: this.positionHelper,
                outQuaternion: this.quaternionHelper,
            });
            borderPosition.setXYZ(i, this.positionHelper.x, this.positionHelper.y, this.positionHelper.z);
        }
        borderPosition.needsUpdate = true;
    }

    createKeyMeshes() {
        const theme = SPATIAL_KEYBOARD_THEMES[this.themeName];
        const keyGeometry = new THREE.BoxGeometry(1, 1, SPATIAL_KEYBOARD_METRICS.keyDepth);
        this.keyStateAttribute = new THREE.InstancedBufferAttribute(new Float32Array(SPATIAL_KEYBOARD_MAX_KEYS), 1);
        this.keyStateAttribute.setUsage(THREE.DynamicDrawUsage);
        keyGeometry.setAttribute('instanceKeyState', this.keyStateAttribute);
        const keyMaterial = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: true,
            depthTest: true,
            toneMapped: false,
            fog: false,
            uniforms: {
                idleFill: { value: new THREE.Color(theme.keyFill) },
                hoverFill: { value: new THREE.Color(theme.keyHover) },
                pressedFill: { value: new THREE.Color(theme.keyPressed) },
            },
            vertexShader: `
                attribute float instanceKeyState;
                varying float vKeyState;
                void main() {
                    vKeyState = instanceKeyState;
                    vec4 p = vec4(position, 1.0);
                    #ifdef USE_INSTANCING
                        p = instanceMatrix * p;
                    #endif
                    gl_Position = projectionMatrix * modelViewMatrix * p;
                }
            `,
            fragmentShader: `
                uniform vec3 idleFill;
                uniform vec3 hoverFill;
                uniform vec3 pressedFill;
                varying float vKeyState;
                void main() {
                    vec3 fill = vKeyState > 1.5 ? pressedFill : (vKeyState > 0.5 ? hoverFill : idleFill);
                    gl_FragColor = vec4(fill, 1.0);
                }
            `,
        });
        this.keycaps = new THREE.InstancedMesh(keyGeometry, keyMaterial, SPATIAL_KEYBOARD_MAX_KEYS);
        this.keycaps.name = `XRTextInputKeyboardKeycaps:${this.instanceId}`;
        this.keycaps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.keycaps.frustumCulled = false;
        this.keycaps.renderOrder = 861;
        this.keyboardVisualRoot.add(this.keycaps);

        const glowGeometry = new THREE.BoxGeometry(1, 1, SPATIAL_KEYBOARD_METRICS.keyDepth * 0.66);
        this.keyGlows = new THREE.InstancedMesh(
            glowGeometry,
            new THREE.MeshBasicMaterial({
                color: 0xffffff,
                vertexColors: true,
                transparent: true,
                opacity: theme.glowOpacity,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                depthTest: true,
                toneMapped: false,
                fog: false,
            }),
            SPATIAL_KEYBOARD_MAX_KEYS,
        );
        this.keyGlows.name = `XRTextInputKeyboardKeyGlows:${this.instanceId}`;
        this.keyGlows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.keyGlows.frustumCulled = false;
        this.keyGlows.renderOrder = 860;
        this.keyboardVisualRoot.add(this.keyGlows);

        this.labelCanvas = document.createElement('canvas');
        this.labelCanvas.width = 2048;
        this.labelCanvas.height = 2048;
        this.labelContext = this.labelCanvas.getContext('2d');
        if (!this.labelContext)
            throw new Error('XRTextInputKeyboard label canvas unavailable');
        this.labelTexture = new THREE.CanvasTexture(this.labelCanvas);
        this.labelTexture.colorSpace = THREE.SRGBColorSpace;
        this.labelTexture.minFilter = THREE.LinearMipmapLinearFilter;
        this.labelTexture.magFilter = THREE.LinearFilter;
        this.labelTexture.generateMipmaps = true;
        this.labelTexture.anisotropy = 4;
        const labelGeometry = new THREE.PlaneGeometry(1, 1);
        this.labelUvOffset = new THREE.InstancedBufferAttribute(new Float32Array(SPATIAL_KEYBOARD_MAX_KEYS * 2), 2);
        this.labelUvScale = new THREE.InstancedBufferAttribute(new Float32Array(SPATIAL_KEYBOARD_MAX_KEYS * 2), 2);
        labelGeometry.setAttribute('instanceUvOffset', this.labelUvOffset);
        labelGeometry.setAttribute('instanceUvScale', this.labelUvScale);
        labelGeometry.setAttribute('instanceKeyState', this.keyStateAttribute);
        const labelMaterial = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            uniforms: {
                labelMap: { value: this.labelTexture },
                textColor: { value: new THREE.Color(theme.textColor) },
                interactionTextColor: { value: new THREE.Color(theme.interactionTextColor) },
                accessibilityInteractionColor: { value: new THREE.Color(0xff8a00) },
                accessibilityActive: { value: this.accessibilityActive ? 1.0 : 0.0 },
                labelTexel: { value: new THREE.Vector2(1 / this.labelCanvas.width, 1 / this.labelCanvas.height) },
                opacity: { value: 1.0 },
            },
            vertexShader: `
                attribute vec2 instanceUvOffset;
                attribute vec2 instanceUvScale;
                attribute float instanceKeyState;
                varying vec2 vLabelUv;
                varying float vKeyState;
                void main() {
                    vLabelUv = uv * instanceUvScale + instanceUvOffset;
                    vKeyState = instanceKeyState;
                    vec4 p = vec4(position, 1.0);
                    #ifdef USE_INSTANCING
                        p = instanceMatrix * p;
                    #endif
                    gl_Position = projectionMatrix * modelViewMatrix * p;
                }
            `,
            fragmentShader: `
                uniform sampler2D labelMap;
                uniform vec3 textColor;
                uniform vec3 interactionTextColor;
                uniform vec3 accessibilityInteractionColor;
                uniform float accessibilityActive;
                uniform vec2 labelTexel;
                uniform float opacity;
                varying vec2 vLabelUv;
                varying float vKeyState;

                float alphaAt(vec2 offset) {
                    return texture2D(labelMap, vLabelUv + offset).a;
                }

                void main() {
                    float centerAlpha = alphaAt(vec2(0.0));
                    float interaction = vKeyState > 1.5 ? 1.0 : (vKeyState > 0.5 ? 0.64 : 0.0);
                    float haloAlpha = 0.0;
                    if (interaction > 0.0) {
                        vec2 a = labelTexel * 3.0;
                        vec2 b = labelTexel * 6.0;
                        haloAlpha = max(haloAlpha, alphaAt(vec2( a.x, 0.0)));
                        haloAlpha = max(haloAlpha, alphaAt(vec2(-a.x, 0.0)));
                        haloAlpha = max(haloAlpha, alphaAt(vec2(0.0,  a.y)));
                        haloAlpha = max(haloAlpha, alphaAt(vec2(0.0, -a.y)));
                        haloAlpha = max(haloAlpha, alphaAt(vec2( a.x,  a.y)));
                        haloAlpha = max(haloAlpha, alphaAt(vec2(-a.x,  a.y)));
                        haloAlpha = max(haloAlpha, alphaAt(vec2( a.x, -a.y)));
                        haloAlpha = max(haloAlpha, alphaAt(vec2(-a.x, -a.y)));
                        float wide = 0.0;
                        wide = max(wide, alphaAt(vec2( b.x, 0.0)));
                        wide = max(wide, alphaAt(vec2(-b.x, 0.0)));
                        wide = max(wide, alphaAt(vec2(0.0,  b.y)));
                        wide = max(wide, alphaAt(vec2(0.0, -b.y)));
                        haloAlpha = max(haloAlpha, wide * 0.58);
                    }
                    float haloOnly = max(0.0, haloAlpha - centerAlpha * 0.72);
                    float stateGlow = interaction * (vKeyState > 1.5 ? 0.74 : 0.48);
                    float outAlpha = max(centerAlpha, haloOnly * stateGlow) * opacity;
                    if (outAlpha < 0.018) discard;
                    vec3 activeColor = mix(interactionTextColor, accessibilityInteractionColor, accessibilityActive);
                    vec3 glyphColor = mix(textColor, activeColor, interaction);
                    float glyphWeight = smoothstep(0.035, 0.22, centerAlpha);
                    vec3 finalColor = mix(activeColor, glyphColor, glyphWeight);
                    gl_FragColor = vec4(finalColor, outAlpha);
                }
            `,
        });
        this.keyLabels = new THREE.InstancedMesh(labelGeometry, labelMaterial, SPATIAL_KEYBOARD_MAX_KEYS);
        this.keyLabels.name = `XRTextInputKeyboardLabels:${this.instanceId}`;
        this.keyLabels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.keyLabels.frustumCulled = false;
        this.keyLabels.renderOrder = 863;
        this.keyboardVisualRoot.add(this.keyLabels);
    }

    createThemeToggle() {
        const spacing = SPATIAL_KEYBOARD_METRICS.themeControlSpacing;
        const hitSize = SPATIAL_KEYBOARD_METRICS.themePlateHeight * 0.92;
        this.moonHit = makeTransparentHit(
            hitSize,
            hitSize,
            `XRTextInputKeyboardMoonHit:${this.instanceId}`,
            this.interactionGroupId,
        );
        this.moonHit.position.set(-spacing, 0, 0.012);
        this.sunHit = makeTransparentHit(
            hitSize,
            hitSize,
            `XRTextInputKeyboardSunHit:${this.instanceId}`,
            this.interactionGroupId,
        );
        this.sunHit.position.set(spacing, 0, 0.012);
        this.moonHit.visible = false;
        this.sunHit.visible = false;
        this.themeHitsRoot.add(this.moonHit, this.sunHit);
        this.loadAuthoredThemeToggle();
    }

    loadAuthoredThemeToggle() {
        if (this.themeAuthoredLoadState === 'loading' || this.themeAuthoredLoadState === 'ready')
            return this.themeAuthoredLoadPromise;
        this.themeAuthoredLoadState = 'loading';
        this.themeAuthoredLoadPromise = loadSpatialCardRailKeyboardThemeAuthoredSet()
            .then((set) => {
                if (this.disposed) {
                    try { disposeObjectTree(set?.root); } catch { }
                    return null;
                }
                this.installAuthoredThemeToggle(set);
                this.themeAuthoredLoadState = 'ready';
                return set;
            })
            .catch((error) => {
                this.themeAuthoredLoadState = 'unavailable';
                this.userData.jamosXRThemeAuthoredLoadError = String(error?.message ?? error ?? 'unknown-error');
                return null;
            });
        return this.themeAuthoredLoadPromise;
    }

    installAuthoredThemeToggle(set) {
        if (!set?.root)
            return false;
        const fitScale = (size, targetWidth, targetHeight) => {
            const sx = targetWidth / Math.max(0.0001, Number(size?.x) || 1);
            const sy = targetHeight / Math.max(0.0001, Number(size?.y) || 1);
            return Math.min(sx, sy);
        };
        const pillScale = fitScale(
            set.pill.size,
            SPATIAL_KEYBOARD_METRICS.themePlateWidth,
            SPATIAL_KEYBOARD_METRICS.themePlateHeight * 0.88,
        );
        const iconTarget = SPATIAL_KEYBOARD_METRICS.themePlateHeight * 0.70;
        const moonScale = fitScale(set.moon.size, iconTarget, iconTarget);
        const sunScale = fitScale(set.sun.size, iconTarget, iconTarget);
        const spacing = SPATIAL_KEYBOARD_METRICS.themeControlSpacing;
        set.pill.root.position.set(0, 0, -0.004);
        set.moon.root.position.set(-spacing, 0, 0.002);
        set.sun.root.position.set(spacing, 0, 0.002);
        set.pill.root.scale.setScalar(pillScale);
        set.moon.root.scale.setScalar(moonScale);
        set.sun.root.scale.setScalar(sunScale);
        this.authoredThemeBaseScales = Object.freeze({ pill: pillScale, moon: moonScale, sun: sunScale });
        this.authoredThemeSet = set;
        this.themeRoot.add(set.root);
        this.updateThemeToggleVisuals();
        return true;
    }

    setTheme(theme) {
        const next = theme === SPATIAL_KEYBOARD_THEME.DARK
            ? SPATIAL_KEYBOARD_THEME.DARK
            : SPATIAL_KEYBOARD_THEME.LIGHT;
        if (next === this.themeName)
            return false;
        this.themeName = next;
        this.applyThemePalette();
        this.updateThemeToggleVisuals();
        this.userData.jamosXRTheme = next;
        notifyXRInteractionTargetStateChanged(null, `xr-text-input-keyboard:${this.instanceId}:theme:${next}`);
        return true;
    }

    applyThemePalette() {
        const theme = SPATIAL_KEYBOARD_THEMES[this.themeName];
        if (!theme)
            return;
        if (this.keyboardDeck?.material) {
            this.keyboardDeck.material.color.setHex(theme.deckFill);
            this.keyboardDeck.material.opacity = theme.deckOpacity;
        }
        if (this.keyboardDeckBorder?.material)
            this.keyboardDeckBorder.material.color.setHex(theme.deckEdge);
        const keyUniforms = this.keycaps?.material?.uniforms;
        if (keyUniforms) {
            keyUniforms.idleFill.value.setHex(theme.keyFill);
            keyUniforms.hoverFill.value.setHex(theme.keyHover);
            keyUniforms.pressedFill.value.setHex(theme.keyPressed);
        }
        if (this.keyGlows?.material)
            this.keyGlows.material.opacity = theme.glowOpacity;
        this.applyLabelPaletteUniforms();
        this.applyAllKeyVisuals();
    }

    applyLabelPaletteUniforms() {
        const theme = SPATIAL_KEYBOARD_THEMES[this.themeName];
        const uniforms = this.keyLabels?.material?.uniforms;
        if (!theme || !uniforms)
            return;
        uniforms.textColor.value.setHex(theme.textColor);
        uniforms.interactionTextColor.value.setHex(theme.interactionTextColor);
        uniforms.accessibilityInteractionColor.value.setHex(0xff8a00);
        uniforms.accessibilityActive.value = this.accessibilityActive ? 1.0 : 0.0;
        if (uniforms.opacity)
            uniforms.opacity.value = 1.0;
    }

    setThemeControlState(index, state) {
        if (this.themeControlStates[index] === state)
            return;
        this.themeControlStates[index] = state;
        this.updateThemeToggleVisuals();
    }

    updateThemeToggleVisuals() {
        if (!this.authoredThemeSet || !this.authoredThemeBaseScales)
            return;
        const palette = SPATIAL_KEYBOARD_THEMES[this.themeName];
        const moonState = this.themeControlStates[0];
        const sunState = this.themeControlStates[1];
        const moonBoost = moonState === THEME_CONTROL_STATE.PRESSED ? 1.22 : moonState === THEME_CONTROL_STATE.HOVER ? 1.10 : 1;
        const sunBoost = sunState === THEME_CONTROL_STATE.PRESSED ? 1.22 : sunState === THEME_CONTROL_STATE.HOVER ? 1.10 : 1;
        const moonEmphasis = clamp01(palette.moonEmphasis * moonBoost);
        const sunEmphasis = clamp01(palette.sunEmphasis * sunBoost);
        const moonStateScale = moonState === THEME_CONTROL_STATE.PRESSED ? 0.93 : moonState === THEME_CONTROL_STATE.HOVER ? 1.07 : 1;
        const sunStateScale = sunState === THEME_CONTROL_STATE.PRESSED ? 0.93 : sunState === THEME_CONTROL_STATE.HOVER ? 1.07 : 1;
        this.authoredThemeSet.moon.root.scale.setScalar(this.authoredThemeBaseScales.moon * moonStateScale);
        this.authoredThemeSet.sun.root.scale.setScalar(this.authoredThemeBaseScales.sun * sunStateScale);
        this.authoredThemeSet.pill.root.scale.setScalar(this.authoredThemeBaseScales.pill);
        this.authoredThemeSet.setOpacity('pill', 1);
        this.authoredThemeSet.setOpacity('moon', 0.20 + moonEmphasis * 0.80);
        this.authoredThemeSet.setOpacity('sun', 0.20 + sunEmphasis * 0.80);
    }

    createHitTargets() {
        for (let index = 0; index < SPATIAL_KEYBOARD_MAX_KEYS; index += 1) {
            const target = makeTransparentHit(1, 1, `XRTextInputKeyboardKeyHit_${this.instanceId}_${index}`, this.interactionGroupId);
            target.visible = false;
            this.keyboardHitsRoot.add(target);
            this.keyRuntimes[index].hitTarget = target;
        }
    }

    createForegroundBlocker() {
        this.foregroundBlocker = makeTransparentHit(
            SPATIAL_KEYBOARD_METRICS.deckWidth,
            SPATIAL_KEYBOARD_METRICS.deckHeight,
            `XRTextInputKeyboardForegroundBlocker:${this.instanceId}`,
            this.interactionGroupId,
        );
        this.foregroundBlocker.position.z = SPATIAL_KEYBOARD_METRICS.deckBackZ + 0.001;
        this.foregroundBlocker.visible = false;
        this.keyboardHitsRoot.add(this.foregroundBlocker);
    }

    registerInteractionTargets() {
        attachXRInteractionTarget(this.foregroundBlocker, {
            id: `${this.instanceId}-xr-text-input-keyboard-foreground-blocker`,
            kind: 'xr-text-input-keyboard-blocker',
            object: this.foregroundBlocker,
            root: this.keyboardHitsRoot,
            layer: this.interactionGroupId,
            priority: 180,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover'],
            isEnabled: () => this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN
                && this.enabled
                && !!this.activeTarget
                && this.foregroundBlocker.visible,
            activate: () => false,
        });
        attachXRInteractionTarget(this.moonHit, {
            id: `${this.instanceId}-xr-text-input-keyboard-theme-dark`,
            kind: 'xr-text-input-keyboard-theme',
            object: this.moonHit,
            root: this.themeHitsRoot,
            layer: this.interactionGroupId,
            priority: 212,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: { id: `${this.instanceId}-theme-dark`, type: 'xr-text-input-keyboard-theme', source: 'XRTextInputKeyboard', payload: { theme: 'dark', instanceId: this.instanceId } },
            isEnabled: () => this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN
                && this.enabled
                && !!this.activeTarget
                && this.moonHit.visible,
            onHoverChange: (hovered) => this.setThemeControlState(0, hovered ? THEME_CONTROL_STATE.HOVER : THEME_CONTROL_STATE.IDLE),
            onPressChange: (pressed) => this.setThemeControlState(0, pressed ? THEME_CONTROL_STATE.PRESSED : THEME_CONTROL_STATE.HOVER),
            activate: (context) => {
                const changed = this.setTheme(SPATIAL_KEYBOARD_THEME.DARK);
                if (changed)
                    this.pulse(context, SPATIAL_KEYBOARD_METRICS.themeHapticIntensity, SPATIAL_KEYBOARD_METRICS.themeHapticDurationMs);
                return changed;
            },
        });
        attachXRInteractionTarget(this.sunHit, {
            id: `${this.instanceId}-xr-text-input-keyboard-theme-light`,
            kind: 'xr-text-input-keyboard-theme',
            object: this.sunHit,
            root: this.themeHitsRoot,
            layer: this.interactionGroupId,
            priority: 212,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
            hoverTarget: { id: `${this.instanceId}-theme-light`, type: 'xr-text-input-keyboard-theme', source: 'XRTextInputKeyboard', payload: { theme: 'light', instanceId: this.instanceId } },
            isEnabled: () => this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN
                && this.enabled
                && !!this.activeTarget
                && this.sunHit.visible,
            onHoverChange: (hovered) => this.setThemeControlState(1, hovered ? THEME_CONTROL_STATE.HOVER : THEME_CONTROL_STATE.IDLE),
            onPressChange: (pressed) => this.setThemeControlState(1, pressed ? THEME_CONTROL_STATE.PRESSED : THEME_CONTROL_STATE.HOVER),
            activate: (context) => {
                const changed = this.setTheme(SPATIAL_KEYBOARD_THEME.LIGHT);
                if (changed)
                    this.pulse(context, SPATIAL_KEYBOARD_METRICS.themeHapticIntensity, SPATIAL_KEYBOARD_METRICS.themeHapticDurationMs);
                return changed;
            },
        });
        for (let index = 0; index < SPATIAL_KEYBOARD_MAX_KEYS; index += 1) {
            const runtime = this.keyRuntimes[index];
            attachXRInteractionTarget(runtime.hitTarget, {
                id: `${this.instanceId}-xr-text-input-key-${index}`,
                kind: 'xr-text-input-keyboard-key',
                object: runtime.hitTarget,
                root: this.keyboardHitsRoot,
                layer: this.interactionGroupId,
                priority: 206,
                blocksRaycastBehind: true,
                acceptedModalities: ['controller'],
                acceptedInteractionTypes: ['ray-hover', 'trigger-press'],
                hoverTarget: {
                    id: `${this.instanceId}-xr-text-input-key-${index}`,
                    type: 'xr-text-input-keyboard-key',
                    source: 'XRTextInputKeyboard',
                    payload: { keyIndex: index, instanceId: this.instanceId },
                },
                isEnabled: () => this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN
                    && this.enabled
                    && !!this.activeTarget
                    && runtime.enabled
                    && runtime.hitTarget.visible,
                onHoverChange: (hovered) => this.setKeyState(index, hovered ? KEY_STATE.HOVER : KEY_STATE.IDLE),
                onPressChange: (pressed) => this.setKeyState(index, pressed ? KEY_STATE.PRESSED : KEY_STATE.HOVER),
                activate: (context) => {
                    const result = this.activateKey(index);
                    if (result) {
                        this.pulse(
                            context,
                            SPATIAL_KEYBOARD_METRICS.keyHapticIntensity,
                            SPATIAL_KEYBOARD_METRICS.keyHapticDurationMs,
                        );
                    }
                    return !!result;
                },
            });
        }
    }

    setInteractionVisibility(active) {
        const enabled = active === true && this.enabled && !!this.activeTarget;
        for (let index = 0; index < this.keyCount; index += 1)
            this.keyRuntimes[index].hitTarget.visible = enabled && this.keyRuntimes[index].enabled;
        this.foregroundBlocker.visible = enabled;
        this.moonHit.visible = enabled;
        this.sunHit.visible = enabled;
        this.foregroundBlocker.userData.jamosXRInputActive = enabled;
        this.foregroundBlocker.userData.ignoreXRRaycast = !enabled;
        if (!enabled) {
            this.resetKeyStates();
            this.themeControlStates.fill(THEME_CONTROL_STATE.IDLE);
            this.updateThemeToggleVisuals();
        }
        notifyXRInteractionTargetStateChanged(null, `xr-text-input-keyboard:${this.instanceId}:${enabled ? 'enabled' : 'disabled'}`);
    }

    getInteractiveRoots() {
        if (this.lifecycle !== XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN || !this.activeTarget)
            return [];
        const roots = this.keyRuntimes
            .slice(0, this.keyCount)
            .filter((runtime) => runtime.enabled && runtime.hitTarget.visible)
            .map((runtime) => runtime.hitTarget);
        if (this.moonHit.visible)
            roots.push(this.moonHit);
        if (this.sunHit.visible)
            roots.push(this.sunHit);
        if (this.foregroundBlocker.visible)
            roots.push(this.foregroundBlocker);
        return roots;
    }

    rebuildLayout() {
        const rows = getSpatialCardRailKeyboardRows(this.layer, this.shiftState);
        let runtimeIndex = 0;
        const rowStride = SPATIAL_KEYBOARD_METRICS.keyHeight + SPATIAL_KEYBOARD_METRICS.rowGap;
        const startY = (rows.length - 1) * rowStride * 0.5;
        for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
            const row = rows[rowIndex];
            const totalUnits = row.reduce((sum, key) => sum + key.width, 0);
            const totalWidth = totalUnits * SPATIAL_KEYBOARD_METRICS.keyUnit + (row.length - 1) * SPATIAL_KEYBOARD_METRICS.keyGap;
            let x = -totalWidth * 0.5;
            const y = startY - rowIndex * rowStride;
            for (const definition of row) {
                if (runtimeIndex >= SPATIAL_KEYBOARD_MAX_KEYS)
                    break;
                const width = definition.width * SPATIAL_KEYBOARD_METRICS.keyUnit;
                const runtime = this.keyRuntimes[runtimeIndex];
                runtime.definition = definition;
                runtime.linearX = x + width * 0.5;
                runtime.baseY = y;
                runtime.width = width;
                runtime.enabled = true;
                runtime.hitTarget.visible = this.lifecycle === XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN && !!this.activeTarget;
                runtimeIndex += 1;
                x += width + SPATIAL_KEYBOARD_METRICS.keyGap;
            }
        }
        for (let index = runtimeIndex; index < SPATIAL_KEYBOARD_MAX_KEYS; index += 1) {
            const runtime = this.keyRuntimes[index];
            runtime.enabled = false;
            runtime.definition = null;
            runtime.hitTarget.visible = false;
            this.keyStates[index] = KEY_STATE.IDLE;
            this.positionHelper.set(0, -10, 0);
            this.scaleHelper.set(0, 0, 0);
            this.quaternionHelper.identity();
            this.matrixHelper.compose(this.positionHelper, this.quaternionHelper, this.scaleHelper);
            this.keycaps.setMatrixAt(index, this.matrixHelper);
            this.keyGlows.setMatrixAt(index, this.matrixHelper);
            this.keyLabels.setMatrixAt(index, this.matrixHelper);
        }
        this.keyCount = runtimeIndex;
        this.keycaps.count = runtimeIndex;
        this.keyGlows.count = runtimeIndex;
        this.keyLabels.count = runtimeIndex;
        this.redrawLabelAtlas();
        this.applyAllKeyVisuals();
    }

    redrawLabelAtlas() {
        const ctx = this.labelContext;
        const cellW = this.labelCanvas.width / LABEL_ATLAS_COLUMNS;
        const cellH = this.labelCanvas.height / LABEL_ATLAS_ROWS;
        ctx.clearRect(0, 0, this.labelCanvas.width, this.labelCanvas.height);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0)';
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        const maxTextWidth = cellW * 0.80;
        const maxFontSize = Math.floor(cellH * 0.60);
        const minFontSize = Math.floor(cellH * 0.28);
        for (let index = 0; index < this.keyCount; index += 1) {
            const runtime = this.keyRuntimes[index];
            const col = index % LABEL_ATLAS_COLUMNS;
            const row = Math.floor(index / LABEL_ATLAS_COLUMNS);
            const label = String(runtime.definition?.label ?? '');
            let fontSize = maxFontSize;
            while (fontSize > minFontSize) {
                ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
                if (ctx.measureText(label).width <= maxTextWidth)
                    break;
                fontSize -= 4;
            }
            ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
            ctx.fillText(label, col * cellW + cellW * 0.5, row * cellH + cellH * 0.51);
            this.labelUvOffset.setXY(index, col / LABEL_ATLAS_COLUMNS, 1 - (row + 1) / LABEL_ATLAS_ROWS);
            this.labelUvScale.setXY(index, 1 / LABEL_ATLAS_COLUMNS, 1 / LABEL_ATLAS_ROWS);
        }
        this.labelTexture.needsUpdate = true;
        this.labelUvOffset.needsUpdate = true;
        this.labelUvScale.needsUpdate = true;
    }

    applyAllKeyVisuals() {
        this.updateKeyboardDeckGeometry();
        for (let index = 0; index < this.keyCount; index += 1)
            this.applyKeyVisual(index, false);
        this.keycaps.instanceMatrix.needsUpdate = true;
        this.keyGlows.instanceMatrix.needsUpdate = true;
        this.keyLabels.instanceMatrix.needsUpdate = true;
        this.keyStateAttribute.needsUpdate = true;
        if (this.keyGlows.instanceColor)
            this.keyGlows.instanceColor.needsUpdate = true;
    }

    applyKeyVisual(index, flush = true) {
        const runtime = this.keyRuntimes[index];
        if (!runtime?.enabled)
            return;
        const state = this.keyStates[index];
        const zBias = state === KEY_STATE.HOVER
            ? SPATIAL_KEYBOARD_METRICS.keyHoverLift
            : state === KEY_STATE.PRESSED
                ? -SPATIAL_KEYBOARD_METRICS.keyPressDepth
                : 0;
        resolveSpatialKeyboardArcPose({
            linearX: runtime.linearX,
            baseY: runtime.baseY,
            zBias,
            curvature: this.curvature,
            radius: SPATIAL_KEYBOARD_METRICS.curveRadius,
            mode: this.curveMode,
            outPosition: this.positionHelper,
            outQuaternion: this.quaternionHelper,
        });
        this.scaleHelper.set(runtime.width, SPATIAL_KEYBOARD_METRICS.keyHeight, 1);
        this.matrixHelper.compose(this.positionHelper, this.quaternionHelper, this.scaleHelper);
        this.keycaps.setMatrixAt(index, this.matrixHelper);
        this.keyStateAttribute.setX(index, state);

        this.positionHelper.z += SPATIAL_KEYBOARD_METRICS.keyDepth * 0.54 + 0.0015;
        const labelPlaneSize = SPATIAL_KEYBOARD_METRICS.keyHeight * 0.82;
        this.scaleHelper.set(labelPlaneSize, labelPlaneSize, 1);
        this.labelMatrixHelper.compose(this.positionHelper, this.quaternionHelper, this.scaleHelper);
        this.keyLabels.setMatrixAt(index, this.labelMatrixHelper);

        this.positionHelper.z -= SPATIAL_KEYBOARD_METRICS.keyDepth * 0.60;
        this.scaleHelper.set(runtime.width + 0.012, SPATIAL_KEYBOARD_METRICS.keyHeight + 0.012, 1);
        this.glowMatrixHelper.compose(this.positionHelper, this.quaternionHelper, this.scaleHelper);
        this.keyGlows.setMatrixAt(index, this.glowMatrixHelper);
        this.keyGlows.setColorAt(index, this.colorScratch.setHex(SPATIAL_KEYBOARD_THEMES[this.themeName].keyEdgeIdle));

        resolveSpatialKeyboardArcPose({
            linearX: runtime.linearX,
            baseY: runtime.baseY,
            zBias: SPATIAL_KEYBOARD_METRICS.keyDepth * 0.62,
            curvature: this.curvature,
            radius: SPATIAL_KEYBOARD_METRICS.curveRadius,
            mode: this.curveMode,
            outPosition: this.positionHelper,
            outQuaternion: this.quaternionHelper,
        });
        runtime.hitTarget.position.copy(this.positionHelper);
        runtime.hitTarget.quaternion.copy(this.quaternionHelper);
        runtime.hitTarget.scale.set(
            runtime.width + SPATIAL_KEYBOARD_METRICS.hitPaddingX,
            SPATIAL_KEYBOARD_METRICS.keyHeight + SPATIAL_KEYBOARD_METRICS.hitPaddingY,
            1,
        );
        if (flush) {
            this.keycaps.instanceMatrix.needsUpdate = true;
            this.keyGlows.instanceMatrix.needsUpdate = true;
            this.keyLabels.instanceMatrix.needsUpdate = true;
            this.keyStateAttribute.needsUpdate = true;
            if (this.keyGlows.instanceColor)
                this.keyGlows.instanceColor.needsUpdate = true;
        }
    }

    setKeyState(index, state) {
        if (!Number.isInteger(index) || index < 0 || index >= this.keyCount)
            return;
        if (this.keyStates[index] === state)
            return;
        this.keyStates[index] = state;
        this.applyKeyVisual(index);
    }

    resetKeyStates() {
        for (let index = 0; index < this.keyCount; index += 1) {
            if (this.keyStates[index] === KEY_STATE.IDLE)
                continue;
            this.keyStates[index] = KEY_STATE.IDLE;
            this.applyKeyVisual(index);
        }
    }

    activateKey(index) {
        if (this.lifecycle !== XR_TEXT_INPUT_KEYBOARD_LIFECYCLE.OPEN || !this.activeTarget)
            return null;
        const runtime = this.keyRuntimes[index];
        const definition = runtime?.definition;
        if (!runtime?.enabled || !definition)
            return null;
        switch (definition.command) {
            case 'shift':
                this.shiftState = this.shiftState === SPATIAL_KEYBOARD_SHIFT.ARMED
                    ? SPATIAL_KEYBOARD_SHIFT.OFF
                    : SPATIAL_KEYBOARD_SHIFT.ARMED;
                this.rebuildLayout();
                return 'shift';
            case 'layer':
                this.layer = this.layer === SPATIAL_KEYBOARD_LAYER.LETTERS
                    ? SPATIAL_KEYBOARD_LAYER.SYMBOLS
                    : SPATIAL_KEYBOARD_LAYER.LETTERS;
                this.shiftState = SPATIAL_KEYBOARD_SHIFT.OFF;
                this.rebuildLayout();
                return 'layer';
            case 'space':
                this.appendText(' ');
                return 'space';
            case 'backspace':
                if (this.value.length > 0) {
                    this.value = this.value.slice(0, -1);
                    this.emitInput('backspace');
                }
                return 'backspace';
            case 'enter':
                if (this.multiline) {
                    this.appendText('\n');
                    return 'newline';
                }
                try { this.activeTarget.onSubmit({ id: this.activeTarget.id, value: this.value }); } catch { }
                return 'submit';
            case 'curve':
                this.curveMode = this.curveMode === SPATIAL_KEYBOARD_CURVE_MODE.FLAT
                    ? SPATIAL_KEYBOARD_CURVE_MODE.CONVEX
                    : SPATIAL_KEYBOARD_CURVE_MODE.FLAT;
                this.curvature = this.curveMode === SPATIAL_KEYBOARD_CURVE_MODE.FLAT ? 0 : 1;
                this.rebuildLayout();
                return 'curve';
            default:
                break;
        }
        if (definition.output) {
            const shifted = this.layer === SPATIAL_KEYBOARD_LAYER.LETTERS
                && this.shiftState === SPATIAL_KEYBOARD_SHIFT.ARMED
                && definition.letter;
            this.appendText(shifted ? String(definition.output).toUpperCase() : String(definition.output));
            if (shifted) {
                this.shiftState = SPATIAL_KEYBOARD_SHIFT.OFF;
                this.rebuildLayout();
            }
            return 'output';
        }
        return null;
    }

    appendText(text) {
        if (!text || this.value.length >= this.maxLength)
            return false;
        this.value = (this.value + text).slice(0, this.maxLength);
        this.emitInput('append');
        return true;
    }

    emitInput(source) {
        if (!this.activeTarget)
            return;
        this.activeTarget.value = this.value;
        try {
            this.activeTarget.onInput(this.value, {
                id: this.activeTarget.id,
                source,
                inputMode: this.inputMode,
                multiline: this.multiline,
            });
        }
        catch { }
    }

    setAccessibilityActive(enabled) {
        this.accessibilityActive = enabled === true;
        this.applyLabelPaletteUniforms();
    }

    getDiagnostics() {
        return {
            owner: 'XRTextInputKeyboard',
            instanceId: this.instanceId,
            lifecycle: this.lifecycle,
            enabled: this.enabled,
            activeTargetId: this.activeTarget?.id ?? null,
            valueLength: this.value.length,
            maxLength: this.maxLength,
            inputMode: this.inputMode,
            multiline: this.multiline,
            layer: this.layer,
            shiftState: this.shiftState,
            curveMode: this.curveMode,
            theme: this.themeName,
            themeAuthoredLoadState: this.themeAuthoredLoadState,
            themeAssetSharedWithSpatialKeyboard: true,
            keyCount: this.keyCount,
            activeFrameWork: this.hasActiveFrameWork(),
            keyboardPitchDegrees: THREE.MathUtils.radToDeg(SPATIAL_KEYBOARD_METRICS.keyboardPitchRadians),
            sharedMutableStateWithSpatialSearch: false,
            usesSpatialSearchResolver: false,
            usesSpatialVoiceInput: false,
            usesWorkspaceHeightAdjuster: false,
            interactionKinds: ['controller-ray-trigger', 'hand-ray-pinch', 'direct-poke', 'sun-moon-theme-switch'],
        };
    }

    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        try { this.unsubscribeAccessibility?.(); } catch { }
        this.unsubscribeAccessibility = () => {};
        this.forceHide('dispose');
        for (const runtime of this.keyRuntimes) {
            try { detachXRInteractionTarget(runtime.hitTarget); } catch { }
        }
        try { detachXRInteractionTarget(this.foregroundBlocker); } catch { }
        try { detachXRInteractionTarget(this.moonHit); } catch { }
        try { detachXRInteractionTarget(this.sunHit); } catch { }
        disposeObjectTree(this);
        try { this.removeFromParent(); } catch { }
        try { this.clear(); } catch { }
    }
}
