// @ts-nocheck
import * as THREE from "three";
import {
    attachXRInteractionTarget,
    detachXRInteractionTarget,
    notifyXRInteractionTargetStateChanged,
    XR_INTERACTION_LAYER,
} from "../../XRInteractionTargets.js";
import {
    SPATIAL_KEYBOARD_LAYER,
    SPATIAL_KEYBOARD_SHIFT,
    SPATIAL_KEYBOARD_MAX_KEYS,
    SPATIAL_KEYBOARD_METRICS,
    getSpatialCardRailKeyboardRows,
} from "./SpatialCardRailKeyboardLayout.js";
import {
    SPATIAL_KEYBOARD_CURVE_MODE,
    curveTargetForMode,
    resolveSpatialKeyboardArcPose,
} from "./SpatialCardRailKeyboardArc.js";
import {
    SPATIAL_KEYBOARD_THEME,
    SPATIAL_KEYBOARD_THEMES,
} from "./SpatialCardRailKeyboardTheme.js";
import {
    SPATIAL_CARD_SEARCH_STATUS,
    SpatialCardRailSearchResolver,
} from "./SpatialCardRailSearchResolver.js";
import {
    XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT,
    applyXRSpatialForegroundDepthContract,
    placeXRSpatialForegroundInteractionProxy,
} from "../spatial-rail/XRSpatialForegroundDepthContract.js";
import { sharedXRAccessibilitySessionAuthority } from "../XRAccessibilitySessionAuthority.js";
import { loadSpatialCardRailKeyboardThemeAuthoredSet } from "./SpatialCardRailKeyboardThemeAuthoredGLB.js";
import {
    XRSpatialWorkspaceHeightAdjuster,
    XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION,
} from "./XRSpatialWorkspaceHeightAdjuster.js";

const SPATIAL_LEVELER_BOTTOM_EDGE_INSET_Y = 0.012;

export const SPATIAL_KEYBOARD_LIFECYCLE = Object.freeze({
    HIDDEN: "hidden",
    EMERGING: "emerging",
    OPEN: "open",
    DISMISSING: "dismissing",
});

const KEY_STATE = Object.freeze({ IDLE: 0, HOVER: 1, PRESSED: 2 });
const CONTROL_STATE = Object.freeze({ IDLE: 0, HOVER: 1, PRESSED: 2 });
const LABEL_ATLAS_COLUMNS = 8;
const LABEL_ATLAS_ROWS = 8;
const SEARCH_CANVAS_WIDTH = 1540;
const SEARCH_CANVAS_HEIGHT = 220;
const KEYBOARD_INTERACTION_GROUP = "spatial-card-rail-keyboard:targets";
const _ZERO = new THREE.Vector3(0, 0, 0);
const NO_VOICE_PREVIEW = Object.freeze({ kind: "none" });
const KEYBOARD_TRANSITION_KIND = Object.freeze({
    EMERGE: "emerge",
    DISMISS: "dismiss",
    THEME: "theme",
    CURVE_DIRECT: "curve-direct",
    CURVE_THROUGH_FLAT: "curve-through-flat",
});
const KEYBOARD_TRANSITION_SAMPLERS = Object.freeze({
    [KEYBOARD_TRANSITION_KIND.EMERGE]: (keyboard, transition, progress) => keyboard.sampleEmergenceTransition(transition, progress),
    [KEYBOARD_TRANSITION_KIND.DISMISS]: (keyboard, transition, progress) => keyboard.sampleDismissTransition(transition, progress),
    [KEYBOARD_TRANSITION_KIND.THEME]: (keyboard, transition, progress) => keyboard.sampleThemeTransition(transition, progress),
    [KEYBOARD_TRANSITION_KIND.CURVE_DIRECT]: (keyboard, transition, progress) => keyboard.sampleDirectCurveTransition(transition, progress),
    [KEYBOARD_TRANSITION_KIND.CURVE_THROUGH_FLAT]: (keyboard, transition, progress) => keyboard.sampleThroughFlatCurveTransition(transition, progress),
});
const CURVE_THROUGH_FLAT_PHASE_SAMPLERS = Object.freeze({
    collapse: (keyboard, transition, progress) => {
        keyboard.curveMode = transition.fromMode;
        keyboard.curvature = THREE.MathUtils.lerp(transition.curveFrom, 0, easeOutQuart(progress * 2));
    },
    expand: (keyboard, transition, progress) => {
        keyboard.curveMode = transition.toMode;
        keyboard.curvature = THREE.MathUtils.lerp(0, transition.curveTo, easeOutQuart((progress - 0.5) * 2));
    },
});
const VOICE_HAPTIC_BY_KIND = Object.freeze({
    listening: Object.freeze([SPATIAL_KEYBOARD_METRICS.voiceListeningHapticIntensity, SPATIAL_KEYBOARD_METRICS.voiceListeningHapticDurationMs]),
    final: Object.freeze([SPATIAL_KEYBOARD_METRICS.voiceFinalHapticIntensity, SPATIAL_KEYBOARD_METRICS.voiceFinalHapticDurationMs]),
    cancel: Object.freeze([SPATIAL_KEYBOARD_METRICS.voiceCancelHapticIntensity, SPATIAL_KEYBOARD_METRICS.voiceCancelHapticDurationMs]),
    error: Object.freeze([SPATIAL_KEYBOARD_METRICS.voiceErrorHapticIntensity, SPATIAL_KEYBOARD_METRICS.voiceErrorHapticDurationMs]),
});
const VOICE_PREVIEW_EVENT_HANDLERS = Object.freeze({
    "preview-begin": (keyboard, detail) => keyboard.beginVoicePreview(detail),
    "preview-interim": (keyboard, detail) => keyboard.setVoicePreviewTranscript(detail.transcript, detail),
    "preview-final": (keyboard, detail) => keyboard.commitVoiceTranscript(detail.transcript, detail),
    "preview-cancel": (keyboard, detail) => keyboard.cancelVoicePreview(detail),
});

function clamp01(value) {
    return THREE.MathUtils.clamp(Number(value) || 0, 0, 1);
}
function easeOutQuart(value) {
    const t = clamp01(value);
    return 1 - Math.pow(1 - t, 4);
}
function easeInCubic(value) {
    const t = clamp01(value);
    return t * t * t;
}
function resolveKeyboardCurveTransitionKind(fromMode, toMode, curvature) {
    return fromMode !== SPATIAL_KEYBOARD_CURVE_MODE.FLAT
        && toMode !== SPATIAL_KEYBOARD_CURVE_MODE.FLAT
        && fromMode !== toMode
        && curvature > 0.001
        ? KEYBOARD_TRANSITION_KIND.CURVE_THROUGH_FLAT
        : KEYBOARD_TRANSITION_KIND.CURVE_DIRECT;
}
function drawRoundedRect(ctx, x, y, width, height, radius) {
    const r = Math.max(0, Math.min(radius, width * 0.5, height * 0.5));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}
function makeTransparentHit(width, height, name) {
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    mesh.name = name;
    mesh.layers.set(XR_INTERACTION_LAYER);
    mesh.userData.jamosXRInteractionGroupId = KEYBOARD_INTERACTION_GROUP;
    return mesh;
}
function makeCircleLine(radius, color, opacity = 1) {
    const points = [];
    for (let i = 0; i < 48; i += 1) {
        const a = (i / 48) * Math.PI * 2;
        points.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    return new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}
function makeCrescentShape(radius = 0.027) {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(radius * 0.44, radius * 0.04, radius * 0.79, 0, Math.PI * 2, false);
    shape.holes.push(hole);
    return shape;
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
function smoothRange(value, start, end) {
    const span = Math.max(0.0001, end - start);
    const t = clamp01((value - start) / span);
    return t * t * (3 - 2 * t);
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

export class SpatialCardRailKeyboardXR extends THREE.Group {
    constructor(options = {}) {
        super();
        this.name = "SpatialCardRailKeyboardXR";
        this.renderOrder = 860;
        this.requestFiniteFrameWork = options.requestFiniteFrameWork ?? (() => {});
        this.onSearchResolution = options.onSearchResolution ?? (() => {});
        this.onSearchCommit = options.onSearchCommit ?? (() => {});
        this.pulse = options.pulse ?? (() => {});
        this.onVoiceToggle = options.onVoiceToggle ?? (() => false);
        this.onVoiceAbortRequested = options.onVoiceAbortRequested ?? (() => false);
        this.maxLength = Math.max(8, Math.round(Number(options.maxLength) || 64));
        this.lifecycle = SPATIAL_KEYBOARD_LIFECYCLE.HIDDEN;
        this.themeName = SPATIAL_KEYBOARD_THEME.LIGHT;
        this.accessibilityActive = sharedXRAccessibilitySessionAuthority.isActive();
        this.unsubscribeAccessibility = () => undefined;
        this.themeAuthoredLoadState = "unloaded";
        this.themeAuthoredLoadPromise = null;
        this.authoredThemeSet = null;
        this.authoredThemeBaseScales = null;
        this.curveMode = SPATIAL_KEYBOARD_CURVE_MODE.CONVEX;
        this.curvature = 1;
        this.layer = SPATIAL_KEYBOARD_LAYER.LETTERS;
        this.shiftState = SPATIAL_KEYBOARD_SHIFT.OFF;
        this.value = "";
        this.transition = null;
        this.keyboardOpacity = 1;
        this.disposed = false;
        this.keyCount = 0;
        this.keyStates = new Uint8Array(SPATIAL_KEYBOARD_MAX_KEYS);
        this.keyRuntimes = Array.from({ length: SPATIAL_KEYBOARD_MAX_KEYS }, (_, index) => ({
            index,
            definition: null,
            linearX: 0,
            baseY: 0,
            width: 0,
            enabled: false,
            hitTarget: null,
        }));
        this.searchResolver = new SpatialCardRailSearchResolver(options.searchEntries ?? [], {
            minimumPrefixLength: options.minimumPrefixLength ?? 2,
        });
        this.searchSnapshot = this.searchResolver.getCurrentResolution();
        this.searchControlState = CONTROL_STATE.IDLE;
        this.searchFieldState = CONTROL_STATE.IDLE;
        this.voiceControlState = CONTROL_STATE.IDLE;
        this.voiceAvailable = false;
        this.voiceState = "unavailable";
        this.voiceErrorCode = null;
        this.voiceCapabilities = null;
        this.voicePreview = NO_VOICE_PREVIEW;
        this.closeControlState = CONTROL_STATE.IDLE;
        this.themeControlStates = new Uint8Array(2);

        this.keyboardRoot = new THREE.Group();
        this.keyboardRoot.name = "SpatialCardRailKeyboardKeyboardRoot";
        this.keyboardVisualRoot = new THREE.Group();
        this.keyboardVisualRoot.name = "SpatialCardRailKeyboardVisualRoot";
        this.keyboardHitsRoot = new THREE.Group();
        this.keyboardHitsRoot.name = "SpatialCardRailKeyboardHitsRoot";
        this.keyboardVisualRoot.rotation.x = SPATIAL_KEYBOARD_METRICS.keyboardPitchRadians;
        this.keyboardHitsRoot.rotation.x = SPATIAL_KEYBOARD_METRICS.keyboardPitchRadians;
        this.keyboardRoot.add(this.keyboardVisualRoot, this.keyboardHitsRoot);

        // PASS69.497 test mode: preserve the proven grab-start-local-X unlock
        // signal and Y-only workspace authority, but present the capsule with an
        // X-axis 90deg roll. The original Z-upright presentation remains available
        // through workspaceHeightTurnPresentationMode for direct comparison.
        this.workspaceHeightAdjuster = new XRSpatialWorkspaceHeightAdjuster({
            requestFiniteFrameWork: (reason) => this.requestFiniteFrameWork(reason),
            pulse: (context, intensity, durationMs) => this.pulse(context, intensity, durationMs),
            getHeightState: options.getWorkspaceHeightState ?? (() => ({ committedY: 0, previewY: 0, minY: -0.42, maxY: 0.30 })),
            previewHeight: options.previewWorkspaceHeight ?? ((value) => value),
            commitHeight: options.commitWorkspaceHeight ?? ((value) => value),
            cancelPreview: options.cancelWorkspaceHeightPreview ?? (() => 0),
            onHeightChanged: options.onWorkspaceHeightChanged ?? (() => {}),
            metrics: {
                ...(options.workspaceHeightMetrics ?? {}),
                turnPresentationMode: options.workspaceHeightTurnPresentationMode
                    ?? options.workspaceHeightMetrics?.turnPresentationMode
                    ?? XR_SPATIAL_WORKSPACE_HEIGHT_TURN_PRESENTATION.X_ROLL_TEST,
            },
            isEnabled: () => this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN && this.visible && !this.disposed,
        });
        this.keyboardVisualRoot.add(this.workspaceHeightAdjuster.visualRoot);
        this.keyboardHitsRoot.add(this.workspaceHeightAdjuster.hitTarget);

        this.searchRoot = new THREE.Group();
        this.searchRoot.name = "SpatialCardRailKeyboardSearchRoot";
        this.searchRoot.position.set(0, SPATIAL_KEYBOARD_METRICS.searchY, SPATIAL_KEYBOARD_METRICS.searchZ);
        this.themeRoot = new THREE.Group();
        this.themeRoot.name = "SpatialCardRailKeyboardThemeRoot";
        // Theme controls travel with the keyboard emergence while preserving the
        // approved final center position between the rail and key field.
        this.themeRoot.position.set(
            0,
            SPATIAL_KEYBOARD_METRICS.themeY - SPATIAL_KEYBOARD_METRICS.keyboardFinalY,
            SPATIAL_KEYBOARD_METRICS.themeZ - SPATIAL_KEYBOARD_METRICS.keyboardFinalZ,
        );
        this.themeHitsRoot = new THREE.Group();
        this.themeHitsRoot.name = "SpatialCardRailKeyboardThemeHitsRoot";
        this.themeRoot.add(this.themeHitsRoot);
        this.keyboardRoot.add(this.themeRoot);

        this.add(this.searchRoot, this.keyboardRoot);

        this.positionHelper = new THREE.Vector3();
        this.quaternionHelper = new THREE.Quaternion();
        this.scaleHelper = new THREE.Vector3();
        this.matrixHelper = new THREE.Matrix4();
        this.glowMatrixHelper = new THREE.Matrix4();
        this.labelMatrixHelper = new THREE.Matrix4();
        this.colorScratch = new THREE.Color();
        this.colorScratchB = new THREE.Color();
        this.themeColorScratch = new THREE.Color();
        this.themeColorScratchB = new THREE.Color();
        this.spawnOffset = new THREE.Vector3(0, SPATIAL_KEYBOARD_METRICS.keyboardSpawnY, SPATIAL_KEYBOARD_METRICS.keyboardSpawnZ);
        this.finalOffset = new THREE.Vector3(0, SPATIAL_KEYBOARD_METRICS.keyboardFinalY, SPATIAL_KEYBOARD_METRICS.keyboardFinalZ);
        this.transitionFrom = new THREE.Vector3();
        this.transitionTo = new THREE.Vector3();

        this.createKeyMeshes();
        this.createSearchField();
        this.createThemeToggle();
        this.unsubscribeAccessibility = sharedXRAccessibilitySessionAuthority.subscribe((state) => {
            this.setAccessibilityActive(state?.kind === "active");
        });
        this.createHitTargets();
        this.registerInteractionTargets();
        this.rebuildLayout();
        // Initial theme is already LIGHT, so setTheme() would intentionally no-op.
        // Paint the initial search/theme controls explicitly once at construction.
        this.applyLabelPaletteUniforms();
        this.redrawSearchField();
        this.updateThemeToggleVisuals();
        this.workspaceHeightAdjuster?.setAccessibilityActive?.(this.accessibilityActive);
        this.setKeyboardOpacity(1);
        this.userData.jamosXRTheme = this.themeName;
        this.keyboardRoot.position.copy(this.finalOffset);
        this.setInteractionVisibility(false);
        this.visible = false;
    }

    resolveThemeColor(property) {
        const transition = this.transition;
        if (transition?.kind !== KEYBOARD_TRANSITION_KIND.THEME)
            return SPATIAL_KEYBOARD_THEMES[this.themeName][property];
        const from = SPATIAL_KEYBOARD_THEMES[transition.fromTheme]?.[property];
        const to = SPATIAL_KEYBOARD_THEMES[transition.toTheme]?.[property];
        if (!Number.isFinite(from) || !Number.isFinite(to))
            return SPATIAL_KEYBOARD_THEMES[this.themeName][property];
        return this.themeColorScratch.setHex(from)
            .lerp(this.themeColorScratchB.setHex(to), transition.mix ?? 0)
            .getHex();
    }

    resolveThemeNumber(property) {
        const transition = this.transition;
        if (transition?.kind !== KEYBOARD_TRANSITION_KIND.THEME)
            return Number(SPATIAL_KEYBOARD_THEMES[this.themeName][property]) || 0;
        const from = Number(SPATIAL_KEYBOARD_THEMES[transition.fromTheme]?.[property]);
        const to = Number(SPATIAL_KEYBOARD_THEMES[transition.toTheme]?.[property]);
        if (!Number.isFinite(from) || !Number.isFinite(to))
            return Number(SPATIAL_KEYBOARD_THEMES[this.themeName][property]) || 0;
        return THREE.MathUtils.lerp(from, to, transition.mix ?? 0);
    }

    createKeyboardDeck() {
        const shape = makeRoundedRectShape(
            SPATIAL_KEYBOARD_METRICS.deckWidth,
            SPATIAL_KEYBOARD_METRICS.deckHeight,
            SPATIAL_KEYBOARD_METRICS.deckCornerRadius,
        );
        const geometry = new THREE.ShapeGeometry(shape, 12);
        this.deckBasePositions = new Float32Array(geometry.attributes.position.array);
        const material = new THREE.MeshBasicMaterial({
            color: SPATIAL_KEYBOARD_THEMES[this.themeName].deckFill,
            transparent: true,
            opacity: SPATIAL_KEYBOARD_THEMES[this.themeName].deckOpacity,
            depthWrite: true,
            side: THREE.FrontSide,
            toneMapped: false,
            fog: false,
        });
        this.keyboardDeck = new THREE.Mesh(geometry, material);
        this.keyboardDeck.name = "SpatialCardRailKeyboardDeck";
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
                toneMapped: false,
            }),
        );
        this.keyboardDeckBorder.name = "SpatialCardRailKeyboardDeckCyanBorder";
        this.keyboardDeckBorder.renderOrder = 859;
        this.keyboardVisualRoot.add(this.keyboardDeckBorder);
        this.deckGeometryCurvature = Number.NaN;
        this.deckGeometryMode = null;
        this.updateKeyboardDeckGeometry();
    }

    updateKeyboardDeckGeometry() {
        if (!this.keyboardDeck || !this.deckBasePositions)
            return;
        if (this.deckGeometryMode === this.curveMode && Math.abs(this.deckGeometryCurvature - this.curvature) <= 0.00001)
            return;
        this.deckGeometryMode = this.curveMode;
        this.deckGeometryCurvature = this.curvature;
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

    applyDeckTheme() {
        if (!this.keyboardDeck)
            return;
        this.keyboardDeck.material.color.setHex(this.resolveThemeColor("deckFill"));
        this.keyboardDeck.material.opacity = this.resolveThemeNumber("deckOpacity") * this.keyboardOpacity;
        this.keyboardDeckBorder.material.color.setHex(this.resolveThemeColor("deckEdge"));
        this.keyboardDeckBorder.material.opacity = 0.72 * this.keyboardOpacity;
        this.keyGlows && (this.keyGlows.material.opacity = this.resolveThemeNumber("glowOpacity") * this.keyboardOpacity);
    }

    setKeyboardOpacity(value) {
        this.keyboardOpacity = clamp01(value);
        this.workspaceHeightAdjuster?.setPresentationOpacity?.(this.keyboardOpacity);
        if (this.keycaps?.material?.uniforms?.opacity)
            this.keycaps.material.uniforms.opacity.value = this.keyboardOpacity;
        if (this.keyLabels?.material?.uniforms?.opacity)
            this.keyLabels.material.uniforms.opacity.value = this.keyboardOpacity;
        this.applyDeckTheme();
        this.updateThemeToggleVisuals();
    }

    createKeyMeshes() {
        this.createKeyboardDeck();
        const keyGeometry = new THREE.BoxGeometry(1, 1, SPATIAL_KEYBOARD_METRICS.keyDepth);
        // PASS69.428: the headset-visible key fill is authored directly by one
        // unlit palette shader. Per-instance data carries only semantic key state;
        // light/dark RGB no longer depends on InstancedMesh.instanceColor.
        this.keyStateAttribute = new THREE.InstancedBufferAttribute(new Float32Array(SPATIAL_KEYBOARD_MAX_KEYS), 1);
        this.keyStateAttribute.setUsage(THREE.DynamicDrawUsage);
        keyGeometry.setAttribute("instanceKeyState", this.keyStateAttribute);
        const keyMaterial = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: true,
            depthTest: true,
            toneMapped: false,
            fog: false,
            uniforms: {
                idleFill: { value: new THREE.Color(SPATIAL_KEYBOARD_THEMES[this.themeName].keyFill) },
                hoverFill: { value: new THREE.Color(SPATIAL_KEYBOARD_THEMES[this.themeName].keyHover) },
                pressedFill: { value: new THREE.Color(SPATIAL_KEYBOARD_THEMES[this.themeName].keyPressed) },
                opacity: { value: 1.0 },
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
                uniform float opacity;
                varying float vKeyState;
                void main() {
                    vec3 fill = idleFill;
                    if (vKeyState > 1.5) {
                        fill = pressedFill;
                    } else if (vKeyState > 0.5) {
                        fill = hoverFill;
                    }
                    gl_FragColor = vec4(fill, opacity);
                }
            `,
        });
        this.keycaps = new THREE.InstancedMesh(keyGeometry, keyMaterial, SPATIAL_KEYBOARD_MAX_KEYS);
        this.keycaps.name = "SpatialCardRailKeyboardKeycaps";
        this.keycaps.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.keycaps.frustumCulled = false;
        this.keycaps.renderOrder = 861;
        this.keyboardVisualRoot.add(this.keycaps);

        const glowGeometry = new THREE.BoxGeometry(1, 1, SPATIAL_KEYBOARD_METRICS.keyDepth * 0.66);
        const glowMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            vertexColors: true,
            transparent: true,
            opacity: SPATIAL_KEYBOARD_THEMES[this.themeName].glowOpacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            fog: false,
        });
        this.keyGlows = new THREE.InstancedMesh(glowGeometry, glowMaterial, SPATIAL_KEYBOARD_MAX_KEYS);
        this.keyGlows.name = "SpatialCardRailKeyboardKeyGlows";
        this.keyGlows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.keyGlows.frustumCulled = false;
        this.keyGlows.renderOrder = 860;
        this.keyboardVisualRoot.add(this.keyGlows);

        this.labelCanvas = document.createElement("canvas");
        this.labelCanvas.width = 2048;
        this.labelCanvas.height = 2048;
        const ctx = this.labelCanvas.getContext("2d");
        if (!ctx)
            throw new Error("SpatialCardRailKeyboardXR label canvas unavailable");
        this.labelContext = ctx;
        this.labelTexture = new THREE.CanvasTexture(this.labelCanvas);
        this.labelTexture.colorSpace = THREE.SRGBColorSpace;
        this.labelTexture.minFilter = THREE.LinearMipmapLinearFilter;
        this.labelTexture.magFilter = THREE.LinearFilter;
        this.labelTexture.generateMipmaps = true;
        this.labelTexture.anisotropy = 4;

        const labelGeometry = new THREE.PlaneGeometry(1, 1);
        this.labelUvOffset = new THREE.InstancedBufferAttribute(new Float32Array(SPATIAL_KEYBOARD_MAX_KEYS * 2), 2);
        this.labelUvScale = new THREE.InstancedBufferAttribute(new Float32Array(SPATIAL_KEYBOARD_MAX_KEYS * 2), 2);
        labelGeometry.setAttribute("instanceUvOffset", this.labelUvOffset);
        labelGeometry.setAttribute("instanceUvScale", this.labelUvScale);
        labelGeometry.setAttribute("instanceKeyState", this.keyStateAttribute);
        const labelMaterial = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            uniforms: {
                labelMap: { value: this.labelTexture },
                textColor: { value: new THREE.Color(0x2d333b) },
                interactionTextColor: { value: new THREE.Color(0x082a46) },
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
        this.keyLabels.name = "SpatialCardRailKeyboardLabels";
        this.keyLabels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.keyLabels.frustumCulled = false;
        this.keyLabels.renderOrder = 863;
        this.keyboardVisualRoot.add(this.keyLabels);
    }

    createSearchField() {
        this.searchCanvas = document.createElement("canvas");
        this.searchCanvas.width = SEARCH_CANVAS_WIDTH;
        this.searchCanvas.height = SEARCH_CANVAS_HEIGHT;
        const ctx = this.searchCanvas.getContext("2d");
        if (!ctx)
            throw new Error("SpatialCardRailKeyboardXR search canvas unavailable");
        this.searchContext = ctx;
        this.searchTexture = new THREE.CanvasTexture(this.searchCanvas);
        this.searchTexture.colorSpace = THREE.SRGBColorSpace;
        this.searchTexture.minFilter = THREE.LinearFilter;
        this.searchTexture.magFilter = THREE.LinearFilter;
        this.searchTexture.generateMipmaps = false;
        this.searchPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(SPATIAL_KEYBOARD_METRICS.searchWidth, SPATIAL_KEYBOARD_METRICS.searchHeight),
            new THREE.MeshBasicMaterial({
                map: this.searchTexture,
                transparent: true,
                alphaTest: XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.alphaTest,
                depthTest: true,
                depthWrite: true,
                toneMapped: false,
            }),
        );
        this.searchPlane.name = "SpatialCardRailKeyboardSearchField";
        this.searchPlane.userData.jamosXRInteractionGroupId = KEYBOARD_INTERACTION_GROUP;
        applyXRSpatialForegroundDepthContract(this.searchPlane, 'spatial-search-visible-surface');
        this.searchRoot.add(this.searchPlane);
        this.searchMicHit = makeTransparentHit(
            SPATIAL_KEYBOARD_METRICS.searchMicHitWidth,
            SPATIAL_KEYBOARD_METRICS.searchMicHitHeight,
            "SpatialCardRailKeyboardSearchMicHit",
        );
        this.searchMicHit.position.set(-SPATIAL_KEYBOARD_METRICS.searchWidth * 0.435, 0, 0);
        placeXRSpatialForegroundInteractionProxy(this.searchMicHit, XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.interactionProxyForwardOffsetMeters, 'spatial-search-mic-hit');
        this.searchRoot.add(this.searchMicHit);
        this.searchClearHit = makeTransparentHit(0.095, SPATIAL_KEYBOARD_METRICS.searchHeight * 0.94, "SpatialCardRailKeyboardSearchClearHit");
        this.searchClearHit.position.set(SPATIAL_KEYBOARD_METRICS.searchWidth * 0.435, 0, 0);
        placeXRSpatialForegroundInteractionProxy(this.searchClearHit, XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.interactionProxyForwardOffsetMeters, 'spatial-search-clear-hit');
        this.searchRoot.add(this.searchClearHit);
        this.closeHit = makeTransparentHit(0.108, 0.108, "SpatialCardRailKeyboardCloseHit");
        this.closeHit.position.set(SPATIAL_KEYBOARD_METRICS.searchWidth * 0.435, -SPATIAL_KEYBOARD_METRICS.searchHeight * 0.92, 0.004);
        placeXRSpatialForegroundInteractionProxy(this.closeHit, XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.interactionProxyForwardOffsetMeters, 'spatial-keyboard-close-hit');
        this.searchRoot.add(this.closeHit);
        this.closeRoot = new THREE.Group();
        this.closeRoot.name = "SpatialCardRailKeyboardCloseControl";
        this.closeRoot.position.copy(this.closeHit.position);
        this.closeRoot.position.z = 0.006;
        this.closeRing = makeCircleLine(0.044, 0x5fe9ff, 0.88);
        this.closeCross = new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(-0.021, -0.021, 0.001), new THREE.Vector3(0.021, 0.021, 0.001),
                new THREE.Vector3(0.021, -0.021, 0.001), new THREE.Vector3(-0.021, 0.021, 0.001),
            ]),
            new THREE.LineBasicMaterial({ color: 0xe9fbff, transparent: true, opacity: 0.94, depthWrite: false }),
        );
        this.closeRoot.add(this.closeRing, this.closeCross);
        this.searchRoot.add(this.closeRoot);
    }

    createThemeToggle() {
        this.themeProceduralRoot = new THREE.Group();
        this.themeProceduralRoot.name = "SpatialCardRailKeyboardThemeProceduralFallback";
        this.themeRoot.add(this.themeProceduralRoot);
        const plateShape = makeRoundedRectShape(
            SPATIAL_KEYBOARD_METRICS.themePlateWidth,
            SPATIAL_KEYBOARD_METRICS.themePlateHeight,
            SPATIAL_KEYBOARD_METRICS.themePlateHeight * 0.48,
        );
        this.themePlate = new THREE.Mesh(
            new THREE.ShapeGeometry(plateShape, 10),
            new THREE.MeshBasicMaterial({
                color: 0x07131d,
                transparent: true,
                opacity: 0.72,
                depthWrite: false,
                toneMapped: false,
            }),
        );
        this.themePlate.name = "SpatialCardRailKeyboardThemePlate";
        this.themePlate.position.z = -0.004;
        this.themePlate.renderOrder = 866;
        this.themeProceduralRoot.add(this.themePlate);
        const plateOutlinePoints = plateShape.getSpacedPoints(56).map((point) => new THREE.Vector3(point.x, point.y, -0.002));
        this.themePlateBorder = new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(plateOutlinePoints),
            new THREE.LineBasicMaterial({ color: 0x34dfff, transparent: true, opacity: 0.30, depthWrite: false, toneMapped: false }),
        );
        this.themePlateBorder.name = "SpatialCardRailKeyboardThemePlateBorder";
        this.themePlateBorder.renderOrder = 867;
        this.themeProceduralRoot.add(this.themePlateBorder);
        this.themeDivider = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(0, -0.023, 0.000),
                new THREE.Vector3(0, 0.023, 0.000),
            ]),
            new THREE.LineBasicMaterial({ color: 0xaedcea, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false }),
        );
        this.themeDivider.name = "SpatialCardRailKeyboardThemeDivider";
        this.themeDivider.renderOrder = 868;
        this.themeProceduralRoot.add(this.themeDivider);

        const spacing = SPATIAL_KEYBOARD_METRICS.themeControlSpacing;
        const iconScale = SPATIAL_KEYBOARD_METRICS.themeIconScale;
        this.moonRoot = new THREE.Group();
        this.moonRoot.name = "SpatialCardRailKeyboardMoonControl";
        this.moonRoot.position.x = -spacing;
        const moonShape = makeCrescentShape(0.027);
        this.moonBorder = new THREE.Mesh(new THREE.ShapeGeometry(moonShape), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
        this.moonBorder.scale.setScalar(1.14);
        this.moonBorder.position.z = -0.001;
        this.moonFill = new THREE.Mesh(new THREE.ShapeGeometry(moonShape), new THREE.MeshBasicMaterial({ color: 0x24d8ff, transparent: true, opacity: 1, depthWrite: false, toneMapped: false }));
        this.moonFill.position.z = 0.001;
        this.moonHalo = makeCircleLine(0.038, 0x63e9ff, 0.9);
        this.moonRoot.add(this.moonBorder, this.moonFill, this.moonHalo);
        this.moonRoot.scale.setScalar(iconScale);
        this.themeProceduralRoot.add(this.moonRoot);

        this.sunRoot = new THREE.Group();
        this.sunRoot.name = "SpatialCardRailKeyboardSunControl";
        this.sunRoot.position.x = spacing;
        this.sunRing = makeCircleLine(0.038, 0x42ddff, 0.9);
        this.sunRoot.add(this.sunRing);
        this.sunDisk = new THREE.Mesh(new THREE.CircleGeometry(0.021, 36), new THREE.MeshBasicMaterial({ color: 0xff982e, transparent: true, opacity: 1, depthWrite: false, toneMapped: false }));
        this.sunBlueCore = new THREE.Mesh(new THREE.CircleGeometry(0.0125, 32), new THREE.MeshBasicMaterial({ color: 0x2b86ff, transparent: true, opacity: 0.96, depthWrite: false, toneMapped: false }));
        this.sunBlueCore.position.z = 0.001;
        this.sunWhiteCore = new THREE.Mesh(new THREE.CircleGeometry(0.0058, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, toneMapped: false }));
        this.sunWhiteCore.position.z = 0.002;
        this.sunRoot.add(this.sunDisk, this.sunBlueCore, this.sunWhiteCore);
        this.sunRays = [];
        for (let i = 0; i < 8; i += 1) {
            const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.006, 0.017), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff982e : 0x4e9dff, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
            const a = (i / 8) * Math.PI * 2;
            ray.position.set(Math.cos(a) * 0.031, Math.sin(a) * 0.031, 0);
            ray.rotation.z = a - Math.PI * 0.5;
            this.sunRoot.add(ray);
            this.sunRays.push(ray);
        }
        this.sunRoot.scale.setScalar(iconScale);
        this.themeProceduralRoot.add(this.sunRoot);

        const hitSize = SPATIAL_KEYBOARD_METRICS.themePlateHeight * 0.92;
        this.moonHit = makeTransparentHit(hitSize, hitSize, "SpatialCardRailKeyboardMoonHit");
        this.moonHit.position.set(-spacing, 0, 0.012);
        this.sunHit = makeTransparentHit(hitSize, hitSize, "SpatialCardRailKeyboardSunHit");
        this.sunHit.position.set(spacing, 0, 0.012);
        this.themeHitsRoot.add(this.moonHit, this.sunHit);
        this.loadAuthoredThemeToggle();
    }

    loadAuthoredThemeToggle() {
        if (this.themeAuthoredLoadState === "loading" || this.themeAuthoredLoadState === "ready")
            return this.themeAuthoredLoadPromise;
        this.themeAuthoredLoadState = "loading";
        this.themeAuthoredLoadPromise = loadSpatialCardRailKeyboardThemeAuthoredSet()
            .then((set) => {
                if (this.disposed) {
                    try { disposeObjectTree(set?.root); } catch { }
                    return null;
                }
                this.installAuthoredThemeToggle(set);
                this.themeAuthoredLoadState = "ready";
                return set;
            })
            .catch((error) => {
                this.themeAuthoredLoadState = "fallback";
                this.userData.jamosXRThemeAuthoredLoadError = String(error?.message ?? error ?? "unknown-error");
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
        const pillScale = fitScale(set.pill.size, SPATIAL_KEYBOARD_METRICS.themePlateWidth, SPATIAL_KEYBOARD_METRICS.themePlateHeight * 0.88);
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
        if (this.themeProceduralRoot)
            this.themeProceduralRoot.visible = false;
        this.updateThemeToggleVisuals();
        return true;
    }

    createHitTargets() {
        for (let index = 0; index < SPATIAL_KEYBOARD_MAX_KEYS; index += 1) {
            const target = makeTransparentHit(1, 1, `SpatialCardRailKeyboardKeyHit_${index}`);
            target.visible = false;
            this.keyboardHitsRoot.add(target);
            this.keyRuntimes[index].hitTarget = target;
        }
    }

    registerInteractionTargets() {
        for (let index = 0; index < SPATIAL_KEYBOARD_MAX_KEYS; index += 1) {
            const runtime = this.keyRuntimes[index];
            attachXRInteractionTarget(runtime.hitTarget, {
                id: `spatial-card-rail-keyboard-key-${index}`,
                kind: "spatial-keyboard-key",
                object: runtime.hitTarget,
                root: this.keyboardHitsRoot,
                layer: KEYBOARD_INTERACTION_GROUP,
                acceptedModalities: ["controller"],
                acceptedInteractionTypes: ["ray-hover", "trigger-press"],
                hoverTarget: { id: `spatial-keyboard-key-${index}`, type: "spatial-keyboard-key", source: "SpatialCardRailKeyboardXR", payload: { keyIndex: index } },
                isEnabled: () => this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN && runtime.enabled && runtime.hitTarget.visible,
                onHoverChange: (hovered) => this.setKeyState(index, hovered ? KEY_STATE.HOVER : KEY_STATE.IDLE, "hover"),
                onPressChange: (pressed) => this.setKeyState(index, pressed ? KEY_STATE.PRESSED : KEY_STATE.HOVER, "press"),
                activate: (context) => {
                    this.activateKey(index);
                    this.pulse(
                        context,
                        SPATIAL_KEYBOARD_METRICS.keyHapticIntensity,
                        SPATIAL_KEYBOARD_METRICS.keyHapticDurationMs,
                    );
                },
            });
        }
        attachXRInteractionTarget(this.moonHit, {
            id: "spatial-card-rail-keyboard-theme-dark",
            kind: "spatial-keyboard-theme",
            object: this.moonHit,
            root: this.themeHitsRoot,
            layer: KEYBOARD_INTERACTION_GROUP,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            hoverTarget: { id: "spatial-keyboard-theme-dark", type: "spatial-keyboard-theme", source: "SpatialCardRailKeyboardXR", payload: { theme: "dark" } },
            isEnabled: () => this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN && this.transition?.kind !== KEYBOARD_TRANSITION_KIND.THEME,
            onHoverChange: (hovered) => this.setThemeControlState(0, hovered ? CONTROL_STATE.HOVER : CONTROL_STATE.IDLE),
            onPressChange: (pressed) => this.setThemeControlState(0, pressed ? CONTROL_STATE.PRESSED : CONTROL_STATE.HOVER),
            activate: (context) => {
                if (this.setTheme(SPATIAL_KEYBOARD_THEME.DARK))
                    this.pulse(context, SPATIAL_KEYBOARD_METRICS.themeHapticIntensity, SPATIAL_KEYBOARD_METRICS.themeHapticDurationMs);
            },
        });
        attachXRInteractionTarget(this.sunHit, {
            id: "spatial-card-rail-keyboard-theme-light",
            kind: "spatial-keyboard-theme",
            object: this.sunHit,
            root: this.themeHitsRoot,
            layer: KEYBOARD_INTERACTION_GROUP,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            hoverTarget: { id: "spatial-keyboard-theme-light", type: "spatial-keyboard-theme", source: "SpatialCardRailKeyboardXR", payload: { theme: "light" } },
            isEnabled: () => this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN && this.transition?.kind !== KEYBOARD_TRANSITION_KIND.THEME,
            onHoverChange: (hovered) => this.setThemeControlState(1, hovered ? CONTROL_STATE.HOVER : CONTROL_STATE.IDLE),
            onPressChange: (pressed) => this.setThemeControlState(1, pressed ? CONTROL_STATE.PRESSED : CONTROL_STATE.HOVER),
            activate: (context) => {
                if (this.setTheme(SPATIAL_KEYBOARD_THEME.LIGHT))
                    this.pulse(context, SPATIAL_KEYBOARD_METRICS.themeHapticIntensity, SPATIAL_KEYBOARD_METRICS.themeHapticDurationMs);
            },
        });
        {
            const heightHandle = this.workspaceHeightAdjuster.getInteractionTargetDescriptor();
            this.workspaceHeightAdjuster.hitTarget.layers.set(XR_INTERACTION_LAYER);
            this.workspaceHeightAdjuster.hitTarget.userData.jamosXRInteractionGroupId = KEYBOARD_INTERACTION_GROUP;
            attachXRInteractionTarget(this.workspaceHeightAdjuster.hitTarget, {
                ...heightHandle,
                root: this.keyboardHitsRoot,
                layer: KEYBOARD_INTERACTION_GROUP,
                priority: 970,
                blocksRaycastBehind: true,
            });
        }
        attachXRInteractionTarget(this.searchMicHit, {
            id: "spatial-card-rail-keyboard-search-mic",
            kind: "spatial-keyboard-voice-control",
            object: this.searchMicHit,
            root: this.searchRoot,
            layer: KEYBOARD_INTERACTION_GROUP,
            priority: SPATIAL_KEYBOARD_METRICS.searchMicInteractionPriority,
            blocksRaycastBehind: true,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            hoverTarget: { id: "spatial-keyboard-search-mic", type: "spatial-keyboard-voice-control", source: "SpatialCardRailKeyboardXR" },
            isEnabled: () => this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN && this.voiceAvailable,
            onHoverChange: (hovered) => { this.voiceControlState = hovered ? CONTROL_STATE.HOVER : CONTROL_STATE.IDLE; this.redrawSearchField(); },
            onPressChange: (pressed) => { this.voiceControlState = pressed ? CONTROL_STATE.PRESSED : CONTROL_STATE.HOVER; this.redrawSearchField(); },
            activate: (context) => {
                const voiceContext = { ...(context ?? {}), queryRevision: this.searchSnapshot?.queryRevision ?? 0 };
                const handled = this.onVoiceToggle(voiceContext);
                if (handled !== false)
                    this.pulse(context, SPATIAL_KEYBOARD_METRICS.voicePressHapticIntensity, SPATIAL_KEYBOARD_METRICS.voicePressHapticDurationMs);
            },
        });
        attachXRInteractionTarget(this.searchPlane, {
            id: "spatial-card-rail-keyboard-search-field",
            kind: "spatial-keyboard-search-field",
            object: this.searchPlane,
            root: this.searchRoot,
            layer: KEYBOARD_INTERACTION_GROUP,
            priority: SPATIAL_KEYBOARD_METRICS.searchFieldInteractionPriority,
            blocksRaycastBehind: true,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            hoverTarget: { id: "spatial-card-rail-keyboard-search-field", type: "spatial-keyboard-search-field", source: "SpatialCardRailKeyboardXR" },
            isEnabled: () => this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN,
            onHoverChange: (hovered) => {
                this.searchFieldState = hovered ? CONTROL_STATE.HOVER : CONTROL_STATE.IDLE;
                this.redrawSearchField();
            },
            onPressChange: (pressed) => {
                this.searchFieldState = pressed ? CONTROL_STATE.PRESSED : CONTROL_STATE.HOVER;
                this.redrawSearchField();
            },
        });
        attachXRInteractionTarget(this.searchClearHit, {
            id: "spatial-card-rail-keyboard-search-clear",
            kind: "spatial-keyboard-search-control",
            object: this.searchClearHit,
            root: this.searchRoot,
            layer: KEYBOARD_INTERACTION_GROUP,
            priority: SPATIAL_KEYBOARD_METRICS.searchClearInteractionPriority,
            blocksRaycastBehind: true,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            hoverTarget: { id: "spatial-keyboard-search-clear", type: "spatial-keyboard-search-control", source: "SpatialCardRailKeyboardXR" },
            isEnabled: () => this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN && this.value.length > 0,
            onHoverChange: (hovered) => { this.searchControlState = hovered ? CONTROL_STATE.HOVER : CONTROL_STATE.IDLE; this.redrawSearchField(); },
            onPressChange: (pressed) => { this.searchControlState = pressed ? CONTROL_STATE.PRESSED : CONTROL_STATE.HOVER; this.redrawSearchField(); },
            activate: (context) => {
                this.onVoiceAbortRequested("search-clear");
                this.clearSearch();
                this.pulse(context, SPATIAL_KEYBOARD_METRICS.clearHapticIntensity, SPATIAL_KEYBOARD_METRICS.clearHapticDurationMs);
            },
        });
        attachXRInteractionTarget(this.closeHit, {
            id: "spatial-card-rail-keyboard-close",
            kind: "spatial-keyboard-close-control",
            object: this.closeHit,
            root: this.searchRoot,
            layer: KEYBOARD_INTERACTION_GROUP,
            priority: SPATIAL_KEYBOARD_METRICS.keyboardCloseInteractionPriority,
            blocksRaycastBehind: true,
            acceptedModalities: ["controller"],
            acceptedInteractionTypes: ["ray-hover", "trigger-press"],
            hoverTarget: { id: "spatial-keyboard-close", type: "button", source: "SpatialCardRailKeyboardXR" },
            isEnabled: () => this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN,
            onHoverChange: (hovered) => {
                this.closeControlState = hovered ? CONTROL_STATE.HOVER : CONTROL_STATE.IDLE;
                this.redrawSearchField();
            },
            onPressChange: (pressed) => {
                this.closeControlState = pressed ? CONTROL_STATE.PRESSED : CONTROL_STATE.HOVER;
                this.redrawSearchField();
            },
            activate: (context) => {
                this.onVoiceAbortRequested("keyboard-close");
                this.dismiss();
                this.pulse(context, SPATIAL_KEYBOARD_METRICS.closeHapticIntensity, SPATIAL_KEYBOARD_METRICS.closeHapticDurationMs);
                this.options.onDismiss?.("keyboard-close-control");
            },
        });
    }

    getInteractiveRoots() {
        if (!this.visible || this.lifecycle !== SPATIAL_KEYBOARD_LIFECYCLE.OPEN)
            return [];
        return [this.keyboardHitsRoot, this.themeHitsRoot, this.searchRoot];
    }

    setSearchEntries(entries) {
        const result = this.searchResolver.setEntries(entries ?? []);
        this.searchSnapshot = result.snapshot;
        this.voicePreview = NO_VOICE_PREVIEW;
        this.value = "";
        this.redrawSearchField();
    }

    syncRailScaleCompensation(railRoot = this.parent) {
        const scale = Math.max(0.0001, Number(railRoot?.scale?.x) || 1);
        const inverse = 1 / scale;
        this.scale.setScalar(inverse);
        this.userData.jamosXRScaleCompensation = inverse;
        this.userData.jamosXRScaleCompensationPolicy = "rail-root-child-pose-inheritance-with-uniform-inverse-scale-no-frame-polling";
    }

    show() {
        if (this.disposed || this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN || this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.EMERGING)
            return false;
        this.visible = true;
        this.lifecycle = SPATIAL_KEYBOARD_LIFECYCLE.EMERGING;
        this.transitionFrom.copy(this.spawnOffset);
        this.transitionTo.copy(this.finalOffset);
        this.keyboardRoot.position.copy(this.transitionFrom);
        this.curvature = 0;
        this.setKeyboardOpacity(0);
        this.applyAllKeyVisuals();
        this.setInteractionVisibility(false);
        this.transition = {
            kind: KEYBOARD_TRANSITION_KIND.EMERGE,
            elapsed: 0,
            duration: SPATIAL_KEYBOARD_METRICS.emergenceSeconds,
            curveFrom: 0,
            curveTo: curveTargetForMode(this.curveMode),
        };
        this.requestFiniteFrameWork("spatial-keyboard-emerge-pass69.422");
        return true;
    }

    dismiss() {
        if (this.disposed || this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.HIDDEN || this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.DISMISSING)
            return false;
        this.lifecycle = SPATIAL_KEYBOARD_LIFECYCLE.DISMISSING;
        this.setInteractionVisibility(false);
        this.transitionFrom.copy(this.keyboardRoot.position);
        this.transitionTo.copy(this.spawnOffset);
        this.transition = {
            kind: KEYBOARD_TRANSITION_KIND.DISMISS,
            elapsed: 0,
            duration: SPATIAL_KEYBOARD_METRICS.dismissSeconds,
            curveFrom: this.curvature,
            curveTo: 0,
            opacityFrom: this.keyboardOpacity,
        };
        this.requestFiniteFrameWork("spatial-keyboard-dismiss-pass69.422");
        return true;
    }

    forceHide() {
        if (this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.HIDDEN && !this.visible)
            return false;
        try { this.workspaceHeightAdjuster?.cancelGrab?.({ sourceId: this.workspaceHeightAdjuster?.grabSourceId }, "keyboard-force-hide"); } catch {}
        this.transition = null;
        this.lifecycle = SPATIAL_KEYBOARD_LIFECYCLE.HIDDEN;
        this.visible = false;
        this.keyboardRoot.position.copy(this.finalOffset);
        this.curvature = curveTargetForMode(this.curveMode);
        this.setKeyboardOpacity(1);
        this.setInteractionVisibility(false);
        this.resetKeyStates();
        this.onVoiceAbortRequested("keyboard-force-hide");
        this.clearSearch(false);
        return true;
    }

    hasActiveFrameWork() {
        return this.transition !== null || this.workspaceHeightAdjuster?.hasActiveFrameWork?.() === true;
    }

    sampleEmergenceTransition(transition, progress) {
        const travel = easeOutQuart(progress);
        const curve = easeOutQuart(smoothRange(
            progress,
            SPATIAL_KEYBOARD_METRICS.emergenceCurveStart,
            SPATIAL_KEYBOARD_METRICS.emergenceCurveEnd,
        ));
        const opacity = smoothRange(
            progress,
            SPATIAL_KEYBOARD_METRICS.emergenceOpacityStart,
            SPATIAL_KEYBOARD_METRICS.emergenceOpacityEnd,
        );
        this.keyboardRoot.position.lerpVectors(this.transitionFrom, this.transitionTo, travel);
        this.curvature = THREE.MathUtils.lerp(transition.curveFrom, transition.curveTo, curve);
        this.setKeyboardOpacity(opacity);
        this.applyAllKeyVisuals();
        if (progress >= 1) {
            this.keyboardRoot.position.copy(this.finalOffset);
            this.curvature = transition.curveTo;
            this.setKeyboardOpacity(1);
            this.applyAllKeyVisuals();
            this.transition = null;
            this.lifecycle = SPATIAL_KEYBOARD_LIFECYCLE.OPEN;
            this.setInteractionVisibility(true);
        }
    }

    sampleDismissTransition(transition, progress) {
        const travel = easeInCubic(progress);
        const fade = 1 - smoothRange(progress, 0.08, 0.78);
        this.keyboardRoot.position.lerpVectors(this.transitionFrom, this.transitionTo, travel);
        this.curvature = THREE.MathUtils.lerp(transition.curveFrom, transition.curveTo, travel);
        this.setKeyboardOpacity((transition.opacityFrom ?? 1) * fade);
        this.applyAllKeyVisuals();
        if (progress >= 1)
            this.forceHide();
    }

    sampleDirectCurveTransition(transition, progress) {
        this.curvature = THREE.MathUtils.lerp(transition.curveFrom, transition.curveTo, easeOutQuart(progress));
        this.applyAllKeyVisuals();
        if (progress >= 1) {
            this.curveMode = transition.toMode;
            this.curvature = transition.curveTo;
            this.applyAllKeyVisuals();
            this.transition = null;
        }
    }

    sampleThroughFlatCurveTransition(transition, progress) {
        const phase = progress < 0.5 ? "collapse" : "expand";
        CURVE_THROUGH_FLAT_PHASE_SAMPLERS[phase](this, transition, progress);
        this.applyAllKeyVisuals();
        if (progress >= 1) {
            this.curveMode = transition.toMode;
            this.curvature = transition.curveTo;
            this.applyAllKeyVisuals();
            this.transition = null;
        }
    }

    sampleThemeTransition(transition, progress) {
        transition.mix = easeOutQuart(progress);
        // Theme animation changes palette authority only. Key transforms are not
        // rewritten 56 times per sample; per-key state stays event-driven.
        this.applyDeckTheme();
        this.applyKeyPaletteUniforms();
        this.applyLabelPaletteUniforms();
        this.updateThemeToggleVisuals();
        if (progress >= 1) {
            this.transition = null;
            this.applyDeckTheme();
            this.applyKeyPaletteUniforms();
            this.applyLabelPaletteUniforms();
            this.updateThemeToggleVisuals();
        }
    }

    update(dt) {
        try { this.workspaceHeightAdjuster?.update?.(dt); } catch {}
        const transition = this.transition;
        if (!transition)
            return;
        transition.elapsed += Math.max(0, Math.min(Number(dt) || 0, 0.1));
        const progress = Math.min(1, transition.elapsed / Math.max(0.001, transition.duration));
        const sampler = KEYBOARD_TRANSITION_SAMPLERS[transition.kind];
        if (typeof sampler !== "function") {
            this.transition = null;
            return;
        }
        sampler(this, transition, progress);
    }

    setCurveMode(mode, options = {}) {
        const next = mode === SPATIAL_KEYBOARD_CURVE_MODE.FLAT
            ? SPATIAL_KEYBOARD_CURVE_MODE.FLAT
            : mode === SPATIAL_KEYBOARD_CURVE_MODE.CONCAVE
                ? SPATIAL_KEYBOARD_CURVE_MODE.CONCAVE
                : SPATIAL_KEYBOARD_CURVE_MODE.CONVEX;
        const target = curveTargetForMode(next);
        if (next === this.curveMode && Math.abs(this.curvature - target) <= 0.0001)
            return false;
        const animate = options.animate !== false
            && this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN
            && this.transition === null;
        if (!animate) {
            this.transition = null;
            this.curveMode = next;
            this.curvature = target;
            this.applyAllKeyVisuals();
            return true;
        }

        const fromMode = this.curveMode;
        const kind = resolveKeyboardCurveTransitionKind(fromMode, next, this.curvature);
        if (kind === KEYBOARD_TRANSITION_KIND.CURVE_DIRECT && fromMode === SPATIAL_KEYBOARD_CURVE_MODE.FLAT)
            this.curveMode = next;
        this.transition = {
            kind,
            elapsed: 0,
            duration: SPATIAL_KEYBOARD_METRICS.curveTransitionSeconds,
            curveFrom: this.curvature,
            curveTo: target,
            fromMode,
            toMode: next,
        };
        this.requestFiniteFrameWork(`spatial-keyboard-curve-pass69.426:${next}`);
        return true;
    }

    applyLabelPaletteUniforms() {
        const uniforms = this.keyLabels?.material?.uniforms;
        if (!uniforms)
            return;
        uniforms.textColor.value.setHex(this.resolveThemeColor("textColor"));
        uniforms.interactionTextColor.value.setHex(this.resolveThemeColor("interactionTextColor"));
        uniforms.accessibilityInteractionColor.value.setHex(0xff8a00);
        uniforms.accessibilityActive.value = this.accessibilityActive ? 1.0 : 0.0;
    }

    setAccessibilityActive(enabled) {
        const next = enabled === true;
        if (this.accessibilityActive === next)
            return false;
        this.accessibilityActive = next;
        this.applyLabelPaletteUniforms();
        this.workspaceHeightAdjuster?.setAccessibilityActive?.(next);
        this.userData.jamosXRAccessibilityCharacterGlow = next ? "orange-active" : "theme-active";
        return true;
    }

    setTheme(theme) {
        const next = theme === SPATIAL_KEYBOARD_THEME.DARK ? SPATIAL_KEYBOARD_THEME.DARK : SPATIAL_KEYBOARD_THEME.LIGHT;
        if (next === this.themeName)
            return false;
        const previous = this.themeName;
        this.themeName = next;
        this.redrawSearchField();
        this.updateThemeToggleVisuals();
        this.userData.jamosXRTheme = next;

        const animate = this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN && this.transition === null;
        if (!animate) {
            this.applyLabelPaletteUniforms();
            this.applyAllKeyVisuals();
            return true;
        }
        this.transition = {
            kind: KEYBOARD_TRANSITION_KIND.THEME,
            elapsed: 0,
            duration: SPATIAL_KEYBOARD_METRICS.themeTransitionSeconds,
            fromTheme: previous,
            toTheme: next,
            mix: 0,
        };
        this.requestFiniteFrameWork(`spatial-keyboard-theme-pass69.428:${next}`);
        return true;
    }

    setThemeControlState(index, state) {
        this.themeControlStates[index] = state;
        this.updateThemeToggleVisuals();
    }

    updateThemeToggleVisuals() {
        if (!this.moonRoot || !this.sunRoot)
            return;
        const palette = SPATIAL_KEYBOARD_THEMES[this.themeName];
        const moonState = this.themeControlStates[0];
        const sunState = this.themeControlStates[1];
        const moonBoost = moonState === CONTROL_STATE.PRESSED ? 1.22 : moonState === CONTROL_STATE.HOVER ? 1.10 : 1;
        const sunBoost = sunState === CONTROL_STATE.PRESSED ? 1.22 : sunState === CONTROL_STATE.HOVER ? 1.10 : 1;
        const moonEmphasis = clamp01(palette.moonEmphasis * moonBoost);
        const sunEmphasis = clamp01(palette.sunEmphasis * sunBoost);
        const authoredScale = SPATIAL_KEYBOARD_METRICS.themeIconScale;
        this.moonRoot.scale.setScalar(authoredScale * (moonState === CONTROL_STATE.PRESSED ? 0.93 : moonState === CONTROL_STATE.HOVER ? 1.07 : 1));
        this.sunRoot.scale.setScalar(authoredScale * (sunState === CONTROL_STATE.PRESSED ? 0.93 : sunState === CONTROL_STATE.HOVER ? 1.07 : 1));
        const opacity = this.keyboardOpacity;
        this.moonFill.material.opacity = (0.30 + moonEmphasis * 0.70) * opacity;
        this.moonBorder.material.opacity = (0.18 + moonEmphasis * 0.80) * opacity;
        this.moonHalo.material.opacity = (0.10 + moonEmphasis * 0.86) * opacity;
        this.sunDisk.material.opacity = (0.22 + sunEmphasis * 0.78) * opacity;
        this.sunBlueCore.material.opacity = (0.20 + sunEmphasis * 0.76) * opacity;
        this.sunWhiteCore.material.opacity = (0.28 + sunEmphasis * 0.72) * opacity;
        this.sunRing.material.opacity = (0.10 + sunEmphasis * 0.86) * opacity;
        for (const ray of this.sunRays)
            ray.material.opacity = (0.16 + sunEmphasis * 0.84) * opacity;
        if (this.themePlate)
            this.themePlate.material.opacity = 0.72 * opacity;
        if (this.themePlateBorder)
            this.themePlateBorder.material.opacity = 0.30 * opacity;
        if (this.themeDivider)
            this.themeDivider.material.opacity = 0.42 * opacity;
        if (this.authoredThemeSet && this.authoredThemeBaseScales) {
            const moonStateScale = moonState === CONTROL_STATE.PRESSED ? 0.93 : moonState === CONTROL_STATE.HOVER ? 1.07 : 1;
            const sunStateScale = sunState === CONTROL_STATE.PRESSED ? 0.93 : sunState === CONTROL_STATE.HOVER ? 1.07 : 1;
            this.authoredThemeSet.moon.root.scale.setScalar(this.authoredThemeBaseScales.moon * moonStateScale);
            this.authoredThemeSet.sun.root.scale.setScalar(this.authoredThemeBaseScales.sun * sunStateScale);
            this.authoredThemeSet.pill.root.scale.setScalar(this.authoredThemeBaseScales.pill);
            this.authoredThemeSet.setOpacity("pill", opacity);
            this.authoredThemeSet.setOpacity("moon", (0.20 + moonEmphasis * 0.80) * opacity);
            this.authoredThemeSet.setOpacity("sun", (0.20 + sunEmphasis * 0.80) * opacity);
        }
    }

    setKeyState(index, state, reason) {
        const runtime = this.keyRuntimes[index];
        if (!runtime?.enabled)
            return;
        const previous = this.keyStates[index];
        if (previous === state)
            return;
        this.keyStates[index] = state;
        this.applyKeyVisual(index);
        if (reason === "hover" || reason === "press")
            notifyXRInteractionTargetStateChanged(runtime.hitTarget, `spatial-keyboard-key-${reason}`);
    }

    resetKeyStates() {
        for (let index = 0; index < this.keyCount; index += 1) {
            if (this.keyStates[index] === KEY_STATE.IDLE)
                continue;
            this.keyStates[index] = KEY_STATE.IDLE;
            this.applyKeyVisual(index);
        }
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
                const centerX = x + width * 0.5;
                const runtime = this.keyRuntimes[runtimeIndex];
                runtime.definition = definition;
                runtime.linearX = centerX;
                runtime.baseY = y;
                runtime.width = width;
                runtime.enabled = true;
                runtime.hitTarget.visible = this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN;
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
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = "rgba(0,0,0,0)";
        ctx.shadowBlur = 0;
        const maxTextWidth = cellW * 0.80;
        const maxFontSize = Math.floor(cellH * 0.60);
        const minFontSize = Math.floor(cellH * 0.28);
        for (let index = 0; index < this.keyCount; index += 1) {
            const runtime = this.keyRuntimes[index];
            const col = index % LABEL_ATLAS_COLUMNS;
            const row = Math.floor(index / LABEL_ATLAS_COLUMNS);
            const label = String(runtime.definition?.label ?? "");
            let fontSize = maxFontSize;
            while (fontSize > minFontSize) {
                ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
                if (ctx.measureText(label).width <= maxTextWidth)
                    break;
                fontSize -= 4;
            }
            ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
            ctx.fillText(label, col * cellW + cellW * 0.5, row * cellH + cellH * 0.51);
            runtime.labelAtlasFontSize = fontSize;
            this.labelUvOffset.setXY(index, col / LABEL_ATLAS_COLUMNS, 1 - (row + 1) / LABEL_ATLAS_ROWS);
            this.labelUvScale.setXY(index, 1 / LABEL_ATLAS_COLUMNS, 1 / LABEL_ATLAS_ROWS);
        }
        this.labelTexture.needsUpdate = true;
        this.labelUvOffset.needsUpdate = true;
        this.labelUvScale.needsUpdate = true;
    }

    applyKeyPaletteUniforms() {
        const uniforms = this.keycaps?.material?.uniforms;
        if (!uniforms)
            return;
        uniforms.idleFill.value.setHex(this.resolveThemeColor("keyFill"));
        uniforms.hoverFill.value.setHex(this.resolveThemeColor("keyHover"));
        uniforms.pressedFill.value.setHex(this.resolveThemeColor("keyPressed"));
        uniforms.opacity.value = this.keyboardOpacity;
    }

    syncWorkspaceHeightAdjusterAnchor(reason = "keyboard-bottom-edge-layout-sync") {
        if (!this.workspaceHeightAdjuster)
            return false;

        const lowerDeckY = (-SPATIAL_KEYBOARD_METRICS.deckHeight * 0.5) + SPATIAL_LEVELER_BOTTOM_EDGE_INSET_Y;
        resolveSpatialKeyboardArcPose({
            linearX: 0,
            baseY: lowerDeckY,
            zBias: 0,
            curvature: this.curvature,
            radius: SPATIAL_KEYBOARD_METRICS.curveRadius,
            mode: this.curveMode,
            outPosition: this.positionHelper,
            outQuaternion: this.quaternionHelper,
        });
        return this.workspaceHeightAdjuster.setAnchorPose(
            this.positionHelper,
            this.quaternionHelper,
            reason,
        );
    }

    applyAllKeyVisuals() {
        this.updateKeyboardDeckGeometry();
        this.applyDeckTheme();
        this.applyKeyPaletteUniforms();
        this.applyLabelPaletteUniforms();
        for (let index = 0; index < this.keyCount; index += 1)
            this.applyKeyVisual(index, false);
        // PASS69.484: center the handle at the lower deck edge while preserving
        // its separate local-Z stack. It is no longer anchored over Space.
        this.syncWorkspaceHeightAdjusterAnchor("keyboard-bottom-edge-layout-sync");
        this.keycaps.instanceMatrix.needsUpdate = true;
        this.keyGlows.instanceMatrix.needsUpdate = true;
        this.keyLabels.instanceMatrix.needsUpdate = true;
        if (this.keyStateAttribute)
            this.keyStateAttribute.needsUpdate = true;
        if (this.keyGlows.instanceColor)
            this.keyGlows.instanceColor.needsUpdate = true;
    }

    applyKeyVisual(index, flush = true) {
        const runtime = this.keyRuntimes[index];
        if (!runtime?.enabled)
            return;
        const state = this.keyStates[index];
        let zBias = 0;
        if (state === KEY_STATE.HOVER) {
            zBias = SPATIAL_KEYBOARD_METRICS.keyHoverLift;
        }
        else if (state === KEY_STATE.PRESSED) {
            zBias = -SPATIAL_KEYBOARD_METRICS.keyPressDepth;
        }
        // PASS69.459: key-body glow remains at its idle theme color. Interaction
        // feedback now belongs to the legend glyph itself rather than the key body.
        const edge = this.resolveThemeColor("keyEdgeIdle");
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
        this.keyGlows.setColorAt(index, this.colorScratch.setHex(edge));

        // Hit target remains on the stable unpressed key surface. Visual press/hover
        // never moves the semantic target, so sustained trigger ownership is stable.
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
            if (this.keyStateAttribute)
                this.keyStateAttribute.needsUpdate = true;
            if (this.keyGlows.instanceColor)
                this.keyGlows.instanceColor.needsUpdate = true;
        }
    }

    activateKey(index) {
        if (this.lifecycle !== SPATIAL_KEYBOARD_LIFECYCLE.OPEN)
            return null;
        this.onVoiceAbortRequested("manual-key");
        const runtime = this.keyRuntimes[index];
        const definition = runtime?.definition;
        if (!runtime?.enabled || !definition)
            return null;
        switch (definition.command) {
            case "shift":
                this.shiftState = this.shiftState === SPATIAL_KEYBOARD_SHIFT.ARMED ? SPATIAL_KEYBOARD_SHIFT.OFF : SPATIAL_KEYBOARD_SHIFT.ARMED;
                this.rebuildLayout();
                return "shift";
            case "layer":
                this.layer = this.layer === SPATIAL_KEYBOARD_LAYER.LETTERS ? SPATIAL_KEYBOARD_LAYER.SYMBOLS : SPATIAL_KEYBOARD_LAYER.LETTERS;
                this.shiftState = SPATIAL_KEYBOARD_SHIFT.OFF;
                this.rebuildLayout();
                return "layer";
            case "space":
                this.appendText(" ");
                return "space";
            case "backspace":
                if (this.value.length > 0) {
                    this.value = this.value.slice(0, -1);
                    this.resolveSearchValue();
                }
                return "backspace";
            case "enter": {
                const snapshot = this.searchResolver.getCurrentResolution();
                if (snapshot.status === SPATIAL_CARD_SEARCH_STATUS.UNIQUE && snapshot.entry)
                    this.onSearchCommit(Object.freeze({
                        type: "commit-requested",
                        queryRevision: snapshot.queryRevision,
                        targetKey: snapshot.targetKey,
                        snapshot,
                        target: Object.freeze({
                            route: snapshot.entry.route,
                            sectionId: snapshot.entry.sectionId,
                            sectionIndex: snapshot.entry.sectionIndex,
                            cardIndex: snapshot.entry.cardIndex,
                            entryId: snapshot.entry.id,
                        }),
                    }));
                return "enter";
            }
            case "curve":
                this.setCurveMode(
                    this.curveMode === SPATIAL_KEYBOARD_CURVE_MODE.FLAT
                        ? SPATIAL_KEYBOARD_CURVE_MODE.CONVEX
                        : SPATIAL_KEYBOARD_CURVE_MODE.FLAT,
                    { animate: true },
                );
                return "curve";
            default:
                break;
        }
        if (definition.output) {
            const shifted = this.layer === SPATIAL_KEYBOARD_LAYER.LETTERS && this.shiftState === SPATIAL_KEYBOARD_SHIFT.ARMED && definition.letter;
            this.appendText(shifted ? String(definition.output).toUpperCase() : String(definition.output));
            if (shifted) {
                this.shiftState = SPATIAL_KEYBOARD_SHIFT.OFF;
                this.rebuildLayout();
            }
            return "output";
        }
        return null;
    }

    appendText(text) {
        if (!text || this.value.length >= this.maxLength)
            return;
        this.value = (this.value + text).slice(0, this.maxLength);
        this.resolveSearchValue();
    }

    clearSearch(notify = true) {
        this.voicePreview = NO_VOICE_PREVIEW;
        this.value = "";
        const result = this.searchResolver.reset({ source: { kind: "clear" } });
        this.searchSnapshot = result.snapshot;
        this.redrawSearchField();
        if (notify)
            this.onSearchResolution(result.event);
    }

    setVoiceAvailability(available) {
        this.voiceAvailable = available === true;
        if (!this.voiceAvailable) {
            this.voiceState = "unavailable";
            this.voiceErrorCode = null;
            this.voiceControlState = CONTROL_STATE.IDLE;
            this.applyVoicePreviewEvent({ type: "preview-cancel", outcome: "unavailable", reason: "voice-unavailable" });
        }
        else if (this.voiceState === "unavailable") {
            this.voiceState = "idle";
        }
        this.searchMicHit.visible = this.voiceAvailable && this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN;
        this.redrawSearchField();
        notifyXRInteractionTargetStateChanged(this.searchMicHit, "spatial-keyboard-voice-availability");
    }

    setVoiceState(state, detail = {}) {
        this.voiceState = String(state || (this.voiceAvailable ? "idle" : "unavailable"));
        this.voiceErrorCode = detail?.errorCode ?? null;
        if (detail?.capabilities)
            this.voiceCapabilities = detail.capabilities;
        this.redrawSearchField();
    }

    pulseVoiceFeedback(kind, context = {}) {
        const [intensity = 0, durationMs = 0] = VOICE_HAPTIC_BY_KIND[String(kind || "")] ?? [];
        if (!(intensity > 0) || !(durationMs > 0))
            return false;
        this.pulse(context, intensity, durationMs);
        return true;
    }

    applyVoicePreviewEvent(event = {}) {
        const handler = VOICE_PREVIEW_EVENT_HANDLERS[String(event.type || "")];
        return typeof handler === "function" ? handler(this, event) : false;
    }

    beginVoicePreview(detail = {}) {
        this.voicePreview = Object.freeze({
            kind: "active",
            sessionId: Number(detail.sessionId) || null,
            attemptId: Number(detail.attemptId) || null,
            sourceQueryRevision: Number(detail.sourceQueryRevision) || this.searchSnapshot?.queryRevision || 0,
            previewQueryRevision: this.searchSnapshot?.queryRevision || 0,
            baseValue: this.value,
            transcript: "",
        });
        this.redrawSearchField();
        return true;
    }

    setVoicePreviewTranscript(transcript, detail = {}) {
        const preview = this.voicePreview;
        if (preview.kind !== "active" || (detail.sessionId != null && Number(detail.sessionId) !== preview.sessionId))
            return false;
        const next = String(transcript ?? "").replace(/\s+/g, " ").trim().slice(0, this.maxLength);
        const result = this.searchResolver.resolve(next, {
            source: { kind: "voice", sessionId: preview.sessionId, attemptId: Number(detail.attemptId) || preview.attemptId },
        });
        this.searchSnapshot = result.snapshot;
        this.voicePreview = Object.freeze({
            ...preview,
            attemptId: Number(detail.attemptId) || preview.attemptId,
            previewQueryRevision: result.snapshot.queryRevision,
            transcript: next,
        });
        this.redrawSearchField();
        this.onSearchResolution(result.event);
        return true;
    }

    commitVoiceTranscript(transcript, detail = {}) {
        const preview = this.voicePreview;
        if (preview.kind !== "active" || (detail.sessionId != null && Number(detail.sessionId) !== preview.sessionId))
            return false;
        const next = String(transcript ?? "").replace(/\s+/g, " ").trim().slice(0, this.maxLength);
        this.value = next;
        this.voicePreview = NO_VOICE_PREVIEW;
        this.resolveSearchValue({ kind: "voice", sessionId: preview.sessionId, attemptId: Number(detail.attemptId) || preview.attemptId });
        return true;
    }

    cancelVoicePreview(detail = {}) {
        const preview = this.voicePreview;
        if (preview.kind !== "active")
            return false;
        if (detail.sessionId != null && Number(detail.sessionId) !== preview.sessionId)
            return false;
        this.value = preview.baseValue;
        this.voicePreview = NO_VOICE_PREVIEW;
        const result = this.searchResolver.resolve(this.value, {
            source: { kind: "voice-cancel", sessionId: preview.sessionId, attemptId: Number(detail.attemptId) || preview.attemptId },
        });
        this.searchSnapshot = result.snapshot;
        this.redrawSearchField();
        this.onSearchResolution(result.event);
        return true;
    }

    resolveSearchValue(source = { kind: "keyboard" }) {
        const result = this.searchResolver.resolve(this.value, { source });
        this.searchSnapshot = result.snapshot;
        this.redrawSearchField();
        this.onSearchResolution(result.event);
        return result;
    }

    redrawSearchField() {
        const ctx = this.searchContext;
        const palette = SPATIAL_KEYBOARD_THEMES[this.themeName];
        ctx.clearRect(0, 0, SEARCH_CANVAS_WIDTH, SEARCH_CANVAS_HEIGHT);
        const margin = 18;
        drawRoundedRect(ctx, margin, margin, SEARCH_CANVAS_WIDTH - margin * 2, SEARCH_CANVAS_HEIGHT - margin * 2, palette.searchCornerRadiusPx);
        ctx.fillStyle = palette.searchFill;
        ctx.fill();
        const fieldBoost = this.searchFieldState === CONTROL_STATE.PRESSED ? 1.34 : this.searchFieldState === CONTROL_STATE.HOVER ? 1.16 : 1;
        ctx.lineWidth = (this.searchSnapshot?.status === SPATIAL_CARD_SEARCH_STATUS.UNIQUE ? 8 : 5) * fieldBoost;
        ctx.strokeStyle = this.searchSnapshot?.status === SPATIAL_CARD_SEARCH_STATUS.NO_MATCH ? "rgba(255,151,70,0.94)" : palette.searchStroke;
        ctx.shadowColor = this.searchSnapshot?.status === SPATIAL_CARD_SEARCH_STATUS.NO_MATCH ? "rgba(255,137,55,0.62)" : "rgba(51,216,255,0.62)";
        ctx.shadowBlur = 24;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // PASS69.424 microphone artwork is fully event-authored: state changes
        // redraw the canvas, but there is no waveform, blinking timer, or idle
        // animation loop. Local-processing readiness/usage is shown as a tiny
        // static badge when the browser exposes that capability.
        const micStarting = this.voiceState === "starting";
        const micListening = this.voiceState === "listening";
        const micFinalizing = this.voiceState === "finalizing";
        const micActive = micStarting || micListening || micFinalizing;
        const micError = this.voiceState === "error";
        const micLocal = this.voiceCapabilities?.processingMode === "local";
        const micLocalReady = this.voiceCapabilities?.onDeviceReady === true;
        const micBoost = this.voiceControlState === CONTROL_STATE.PRESSED ? 1.30 : this.voiceControlState === CONTROL_STATE.HOVER ? 1.14 : 1;
        const micColor = !this.voiceAvailable
            ? "rgba(120,140,150,0.40)"
            : micError
                ? "rgba(255,151,70,0.98)"
                : micActive
                    ? "rgba(55,225,255,1.0)"
                    : (this.themeName === SPATIAL_KEYBOARD_THEME.LIGHT ? "rgba(31,86,105,0.94)" : "rgba(195,235,246,0.96)");
        const mx = 82;
        const my = SEARCH_CANVAS_HEIGHT * 0.5;
        ctx.save();
        ctx.strokeStyle = micColor;
        ctx.fillStyle = micColor;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 8 * micBoost;
        if (micActive) {
            ctx.shadowColor = "rgba(55,225,255,0.72)";
            ctx.shadowBlur = micListening ? 24 : 16;
        }
        ctx.beginPath();
        if (typeof ctx.roundRect === "function")
            ctx.roundRect(mx - 15, my - 35, 30, 54, 15);
        else {
            ctx.moveTo(mx - 15, my - 18);
            ctx.quadraticCurveTo(mx - 15, my - 35, mx, my - 35);
            ctx.quadraticCurveTo(mx + 15, my - 35, mx + 15, my - 18);
            ctx.lineTo(mx + 15, my + 4);
            ctx.quadraticCurveTo(mx + 15, my + 19, mx, my + 19);
            ctx.quadraticCurveTo(mx - 15, my + 19, mx - 15, my + 4);
            ctx.closePath();
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(mx, my + 2, 31, 0.10 * Math.PI, 0.90 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mx, my + 33);
        ctx.lineTo(mx, my + 48);
        ctx.moveTo(mx - 20, my + 48);
        ctx.lineTo(mx + 20, my + 48);
        ctx.stroke();
        ctx.shadowBlur = 0;

        if (micActive) {
            ctx.strokeStyle = micListening ? "rgba(57,220,255,0.78)" : "rgba(57,220,255,0.48)";
            ctx.lineWidth = micListening ? 5 : 4;
            if (micStarting)
                ctx.setLineDash([10, 9]);
            ctx.beginPath();
            ctx.arc(mx, my, 48, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            if (micListening) {
                ctx.strokeStyle = "rgba(134,240,255,0.30)";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(mx, my, 56, 0, Math.PI * 2);
                ctx.stroke();
            }
            if (micFinalizing) {
                ctx.strokeStyle = "rgba(224,253,255,0.96)";
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.moveTo(mx + 31, my - 34);
                ctx.lineTo(mx + 39, my - 26);
                ctx.lineTo(mx + 51, my - 43);
                ctx.stroke();
            }
        }
        if (micError) {
            ctx.strokeStyle = "rgba(255,188,126,0.98)";
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(mx - 39, my - 39);
            ctx.lineTo(mx + 39, my + 39);
            ctx.stroke();
        }
        if (this.voiceAvailable && (micLocal || micLocalReady)) {
            const badgeFill = micLocal ? "rgba(40,222,255,0.95)" : "rgba(40,222,255,0.42)";
            ctx.fillStyle = badgeFill;
            ctx.beginPath();
            ctx.arc(mx + 43, my - 42, 10, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        const effectiveValue = this.voicePreview.kind === "active" ? this.voicePreview.transcript : this.value;
        const text = effectiveValue || (micListening ? "Listening…" : "Search JamOS XR");
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.font = effectiveValue ? "700 52px system-ui, -apple-system, sans-serif" : "600 49px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = effectiveValue ? palette.searchText : palette.searchPlaceholder;
        const textX = 162;
        const clearVisible = this.value.length > 0;
        const textMaxWidth = SEARCH_CANVAS_WIDTH - textX - (clearVisible ? 190 : 80);
        ctx.fillText(text, textX, SEARCH_CANVAS_HEIGHT * 0.5 + 2, textMaxWidth);

        // Static spatial caret: no blink timer and no frame polling. It is redrawn
        // only when text/theme/search-control state mutates.
        if (effectiveValue) {
            const measured = Math.min(ctx.measureText(text).width, textMaxWidth);
            const caretX = Math.min(textX + measured + 10, SEARCH_CANVAS_WIDTH - 165);
            ctx.strokeStyle = this.themeName === SPATIAL_KEYBOARD_THEME.LIGHT ? "rgba(38,64,78,0.86)" : "rgba(177,235,250,0.92)";
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(caretX, SEARCH_CANVAS_HEIGHT * 0.5 - 34);
            ctx.lineTo(caretX, SEARCH_CANVAS_HEIGHT * 0.5 + 36);
            ctx.stroke();
        }

        if (clearVisible) {
            const controlBoost = this.searchControlState === CONTROL_STATE.PRESSED ? 1.35 : this.searchControlState === CONTROL_STATE.HOVER ? 1.18 : 1;
            ctx.strokeStyle = this.themeName === SPATIAL_KEYBOARD_THEME.LIGHT ? `rgba(50,70,82,${0.70 * controlBoost})` : `rgba(210,241,250,${0.74 * controlBoost})`;
            ctx.lineWidth = this.searchControlState === CONTROL_STATE.PRESSED ? 10 : 8;
            const cx = SEARCH_CANVAS_WIDTH - 92;
            const cy = SEARCH_CANVAS_HEIGHT * 0.5;
            ctx.beginPath();
            ctx.moveTo(cx - 20, cy - 20);
            ctx.lineTo(cx + 20, cy + 20);
            ctx.moveTo(cx + 20, cy - 20);
            ctx.lineTo(cx - 20, cy + 20);
            ctx.stroke();
        }
        this.searchTexture.needsUpdate = true;
        this.searchClearHit.visible = clearVisible && this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN;
        const closeBoost = this.closeControlState === CONTROL_STATE.PRESSED ? 1.35 : this.closeControlState === CONTROL_STATE.HOVER ? 1.18 : 1;
        this.closeRing.material.opacity = 0.72 * closeBoost;
        this.closeCross.material.opacity = 0.78 * closeBoost;
        this.closeRoot.visible = this.lifecycle === SPATIAL_KEYBOARD_LIFECYCLE.OPEN;
    }

    setInteractionVisibility(active) {
        const enabled = active === true;
        for (let index = 0; index < this.keyCount; index += 1)
            this.keyRuntimes[index].hitTarget.visible = enabled && this.keyRuntimes[index].enabled;
        this.moonHit.visible = enabled;
        this.sunHit.visible = enabled;
        if (this.workspaceHeightAdjuster?.hitTarget)
            this.workspaceHeightAdjuster.hitTarget.visible = enabled;
        if (!enabled)
            try { this.workspaceHeightAdjuster?.cancelGrab?.({ sourceId: this.workspaceHeightAdjuster?.grabSourceId }, "keyboard-interaction-disabled"); } catch {}
        this.searchPlane.userData.jamosXRInputActive = enabled;
        this.searchMicHit.visible = enabled && this.voiceAvailable;
        this.searchClearHit.visible = enabled && this.value.length > 0;
        this.closeHit.visible = enabled;
        this.closeRoot.visible = enabled;
        if (!enabled) {
            this.searchFieldState = CONTROL_STATE.IDLE;
            this.searchControlState = CONTROL_STATE.IDLE;
            this.closeControlState = CONTROL_STATE.IDLE;
            this.voiceControlState = CONTROL_STATE.IDLE;
            this.redrawSearchField();
        }
        notifyXRInteractionTargetStateChanged(null, `spatial-keyboard-interaction-${enabled ? "enabled" : "disabled"}`);
    }

    getDiagnostics() {
        const resolution = this.searchResolver.getCurrentResolution();
        return {
            lifecycle: this.lifecycle,
            theme: this.themeName,
            curveMode: this.curveMode,
            curvature: this.curvature,
            layer: this.layer,
            shiftState: this.shiftState,
            keyCount: this.keyCount,
            query: this.value,
            searchStatus: resolution.status,
            uniqueTargetId: resolution.entry?.id ?? null,
            activeFrameWork: this.hasActiveFrameWork(),
            transitionType: this.transition?.kind ?? null,
            keyboardOpacity: this.keyboardOpacity,
            curveRadius: SPATIAL_KEYBOARD_METRICS.curveRadius,
            keyboardPitchDegrees: THREE.MathUtils.radToDeg(SPATIAL_KEYBOARD_METRICS.keyboardPitchRadians),
            searchFieldBlocksRaycastBehind: true,
            searchSubcontrolsBlockRaycastBehind: true,
            searchForegroundDepthPolicy: this.searchPlane?.userData?.jamosXRSpatialForegroundDepthPolicy ?? null,
            searchForegroundRenderOrder: this.searchPlane?.renderOrder ?? null,
            searchDepthTest: this.searchPlane?.material?.depthTest === true,
            searchDepthWrite: this.searchPlane?.material?.depthWrite === true,
            searchInteractionProxyForwardOffsetMeters: XR_SPATIAL_FOREGROUND_DEPTH_CONTRACT.interactionProxyForwardOffsetMeters,
            voice: {
                available: this.voiceAvailable,
                state: this.voiceState,
                errorCode: this.voiceErrorCode,
                previewActive: this.voicePreview.kind === "active",
                capabilities: this.voiceCapabilities,
            },
            searchY: SPATIAL_KEYBOARD_METRICS.searchY,
            keyboardFinalY: SPATIAL_KEYBOARD_METRICS.keyboardFinalY,
            keyboardFinalZ: SPATIAL_KEYBOARD_METRICS.keyboardFinalZ,
            parentScaleCompensation: this.userData.jamosXRScaleCompensation ?? 1,
            keyRenderAuthority: "pass69.459-unlit-key-palette-plus-aspect-safe-instanced-glyph-state-glow",
            lightKeyContract: Object.freeze({ fill: "#f5f6f8", legend: "#080808", interactedLegend: "#082a46" }),
            accessibilityCharacterGlow: this.accessibilityActive ? "#ff8a00" : null,
            labelAtlas: Object.freeze({ width: this.labelCanvas?.width ?? 0, height: this.labelCanvas?.height ?? 0, mipmapped: this.labelTexture?.generateMipmaps === true, aspectSafeSquarePlanes: true }),
            authoredThemeControl: Object.freeze({ state: this.themeAuthoredLoadState, diagnostics: this.authoredThemeSet?.diagnostics ?? null, oneGlbThreeLogicalComponents: true }),
            workspaceHeightAdjuster: this.workspaceHeightAdjuster?.getDiagnostics?.() ?? null,
            policy: "pass69.497-x-roll-test-mode-plus-readable-leveler-vfx-y-only-session-local-no-idle-polling",
        };
    }

    setWorkspaceHeightTurnPresentationMode(mode, reason = "keyboard-turn-presentation-mode") {
        return this.workspaceHeightAdjuster?.setTurnPresentationMode?.(mode, reason) ?? false;
    }

    cancelWorkspaceHeightAdjustment(reason = "keyboard-height-adjust-cancel") {
        return this.workspaceHeightAdjuster?.cancelGrab?.({ sourceId: this.workspaceHeightAdjuster?.grabSourceId }, reason) ?? false;
    }

    resetWorkspaceHeightForSession(reason = "xr-session-reset") {
        return this.workspaceHeightAdjuster?.resetSession?.(reason) ?? 0;
    }

    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        try { this.unsubscribeAccessibility?.(); } catch { }
        this.unsubscribeAccessibility = () => undefined;
        this.forceHide();
        for (const runtime of this.keyRuntimes) {
            try { detachXRInteractionTarget(runtime.hitTarget); } catch { }
        }
        try { detachXRInteractionTarget(this.moonHit); } catch { }
        try { detachXRInteractionTarget(this.sunHit); } catch { }
        try { detachXRInteractionTarget(this.searchPlane); } catch { }
        try { detachXRInteractionTarget(this.searchMicHit); } catch { }
        try { detachXRInteractionTarget(this.searchClearHit); } catch { }
        try { detachXRInteractionTarget(this.closeHit); } catch { }
        try { detachXRInteractionTarget(this.workspaceHeightAdjuster?.hitTarget); } catch { }
        try { this.workspaceHeightAdjuster?.dispose?.(); } catch { }
        disposeObjectTree(this);
        try { this.parent?.remove?.(this); } catch { }
        try { this.clear?.(); } catch { }
    }
}
