import { getDOMPresenterEventOwner, getDOMPresenterPauseResumeDetail, isOfficialDOMPresenterPauseResumeEvent, reportBlockedDOMPresenterPauseResumeEvent } from './DOMPresenterEventGuard.js';
import { jamosInteractionSurface } from './input/JamOSInteractionSurface.js?v=keyboard-interaction-1';
import * as THREE from 'three';
import { isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
const PASS66_WATER_RIPPLE_OWNER = 'dom-water-ripple';
function pass66WaterRippleOwnerPaused() { try {
    return window.__jamosPass51?.isDOMPresenterPaused?.(PASS66_WATER_RIPPLE_OWNER) === true || window.__jamosBrowserAnimationGate?.isOwnerPaused?.(PASS66_WATER_RIPPLE_OWNER) === true;
}
catch { } return false; }
const MAX_CLICK_RIPPLES = 36;
const MAX_DRAG_RIPPLES = 72;
const FULLSCREEN_VERTEX_SHADER = `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;
const FULLSCREEN_FRAGMENT_SHADER = `
precision highp float;

#define MAX_CLICK_RIPPLES ${MAX_CLICK_RIPPLES}
#define MAX_DRAG_RIPPLES ${MAX_DRAG_RIPPLES}

varying vec2 vUv;

uniform float uTime;
uniform vec2 uResolution;
uniform float uGlobalOpacity;
uniform float uIdleStrength;
uniform float uClickLife;
uniform float uDragLife;
uniform float uRippleScale;
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform vec4 uClickRipples[MAX_CLICK_RIPPLES];
uniform vec4 uDragRipples[MAX_DRAG_RIPPLES];
uniform vec4 uLensExclusion;
uniform float uLensSoftness;

float saturate(float v) {
  return clamp(v, 0.0, 1.0);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

vec2 aspectCorrectedDelta(vec2 uv, vec2 center, float aspect) {
  vec2 delta = uv - center;
  delta.x *= aspect;
  return delta;
}

float lensOutsideMask(vec2 uv, float aspect) {
  if (uLensExclusion.w <= 0.5) {
    return 1.0;
  }

  vec2 delta = aspectCorrectedDelta(uv, uLensExclusion.xy, aspect);
  float dist = length(delta);
  float radius = max(0.0, uLensExclusion.z);
  float softness = max(0.00025, uLensSoftness);

  return smoothstep(radius - softness, radius + softness, dist);
}

float clickRippleHeight(vec4 ripple, vec2 uv, float aspect, inout float energy) {
  float startTime = ripple.z;
  float strength = ripple.w;
  float age = uTime - startTime;

  if (strength <= 0.0 || age <= 0.0 || age >= uClickLife) {
    return 0.0;
  }

  vec2 delta = aspectCorrectedDelta(uv, ripple.xy, aspect);
  float dist = length(delta);
  float scale = max(0.05, uRippleScale);
  float scaledDist = dist / scale;

  float radius = age * 0.42;
  float band = exp(-pow((scaledDist - radius) * 28.0, 2.0));
  float echo = exp(-pow((scaledDist - radius * 0.68) * 22.0, 2.0)) * 0.5;
  float carrier = sin(scaledDist * 52.0 - age * 18.0);
  float damping = exp(-age * 1.55);

  float wave = (band + echo) * carrier * damping * strength;
  energy += (band * 1.2 + echo * 0.65) * damping * strength;
  return wave;
}

float dragRippleHeight(vec4 ripple, vec2 uv, float aspect, inout float energy) {
  float startTime = ripple.z;
  float strength = ripple.w;
  float age = uTime - startTime;

  if (strength <= 0.0 || age <= 0.0 || age >= uDragLife) {
    return 0.0;
  }

  vec2 delta = aspectCorrectedDelta(uv, ripple.xy, aspect);
  float dist = length(delta);
  float scale = max(0.05, uRippleScale);
  float scaledDist = dist / scale;

  float radius = age * 0.22;
  float band = exp(-pow((scaledDist - radius) * 36.0, 2.0));
  float shimmer = sin(scaledDist * 68.0 - age * 24.0);
  float damping = exp(-age * 2.8);

  float wave = band * shimmer * damping * strength;
  energy += band * damping * strength * 0.8;
  return wave;
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float outsideLens = lensOutsideMask(uv, aspect);

  float energy = 0.0;
  float height = 0.0;

  float lowDrift = sin((uv.x * 8.0 + uv.y * 6.0) - uTime * 0.55);
  float crossDrift = sin((uv.x * 13.0 - uv.y * 11.0) + uTime * 0.4);
  height += (lowDrift * 0.0025 + crossDrift * 0.00175) * uIdleStrength;

  for (int i = 0; i < MAX_CLICK_RIPPLES; i++) {
    height += clickRippleHeight(uClickRipples[i], uv, aspect, energy);
  }

  for (int i = 0; i < MAX_DRAG_RIPPLES; i++) {
    height += dragRippleHeight(uDragRipples[i], uv, aspect, energy);
  }

  height *= outsideLens;
  energy *= outsideLens;

  vec2 grad = vec2(dFdx(height), dFdy(height));
  vec3 normal = normalize(vec3(-grad.x * 240.0, -grad.y * 240.0, 1.0));
  vec3 lightDir = normalize(vec3(-0.35, 0.45, 0.85));
  float diffuse = max(dot(normal, lightDir), 0.0);
  float rim = pow(1.0 - max(normal.z, 0.0), 2.2);

  float shimmerNoise = hash21(floor(uv * uResolution.xy * 0.035) + floor(uTime * 24.0));
  float shimmer = smoothstep(0.76, 1.0, shimmerNoise) * saturate(energy * 0.85 + abs(height) * 20.0);

  float crest = smoothstep(0.01, 0.06, abs(height));
  float body = saturate(energy * 0.9 + diffuse * 0.35 + crest * 0.45);
  float edgeGlow = rim * (0.25 + energy * 0.65);

  vec3 color = mix(uPrimaryColor, uSecondaryColor, saturate(0.35 + diffuse * 0.35 + energy * 0.45));
  color += uSecondaryColor * shimmer * 0.55;
  color += vec3(1.0) * crest * 0.18;
  color += uPrimaryColor * edgeGlow * 0.35;

  float alpha = saturate(body + shimmer * 0.35 + edgeGlow * 0.35) * uGlobalOpacity * outsideLens;
  gl_FragColor = vec4(color, alpha);
}
`;
const DEFAULT_OPTIONS = {
    zIndex: 2147483644,
    pixelRatioCap: 1.75,
    opacity: 0.78,
    clickStrength: 1.0,
    dragStrength: 0.30,
    clickLife: 2.8,
    dragLife: 1.2,
    trailStepPx: 18,
    idleStrength: 0.20,
    primaryColor: 0x78c8ff,
    secondaryColor: 0xbff0ff,
    alwaysAnimateIdle: false,
    enabled: true,
    inputMode: 'global',
    primaryPointerOnly: true,
    magnifierExclusionSoftnessPx: 6,
    magnifierClickEmitters: 8,
    magnifierDragEmitters: 3,
    rippleScale: 1.0,
    boot: {
        deferUntilReveal: false,
        startVisible: true,
        startInteractive: true,
    },
};
export class MouseWaterRippleEffect {
    domElement;
    options;
    scene;
    camera;
    renderer;
    material;
    quad;
    clock = new THREE.Clock(false);
    clickRipples = Array.from({ length: MAX_CLICK_RIPPLES }, () => new THREE.Vector4(0.5, 0.5, -1000, 0));
    dragRipples = Array.from({ length: MAX_DRAG_RIPPLES }, () => new THREE.Vector4(0.5, 0.5, -1000, 0));
    clickWriteIndex = 0;
    dragWriteIndex = 0;
    running = false;
    raf = 0;
    disposed = false;
    pass66DomPresenterPaused = false;
    systemEnabled = true;
    requestedVisible = true;
    inputEnabled = true;
    bootHoldActive = false;
    revealTimer = null;
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    pass66DomPresenterPauseBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('pause', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); if (getDOMPresenterEventOwner(e) === PASS66_WATER_RIPPLE_OWNER)
        this.setPass66DOMPresenterPaused(true, String(d.reason ?? 'pause-event')); };
    pass66DomPresenterResumeBound = (e) => { if (!isOfficialDOMPresenterPauseResumeEvent(e)) {
        reportBlockedDOMPresenterPauseResumeEvent('resume', e);
        return;
    } const d = getDOMPresenterPauseResumeDetail(e); if (getDOMPresenterEventOwner(e) === PASS66_WATER_RIPPLE_OWNER)
        this.setPass66DOMPresenterPaused(false, String(d.reason ?? 'resume-event')); };
    cursorMode = 'default';
    pointerIsDown = false;
    activePointerId = null;
    lastPointerX = 0;
    lastPointerY = 0;
    bounds = new DOMRect(0, 0, 1, 1);
    lastWidth = -1;
    lastHeight = -1;
    lastPixelRatio = -1;
    activeRipplesUntil = 0;
    magnifierLens = {
        active: false,
        centerX: 0,
        centerY: 0,
        exclusionRadiusPx: 0,
        rimRadiusPx: 0,
    };
    constructor(options = {}) {
        if (typeof window === 'undefined' || typeof document === 'undefined') {
            throw new Error('MouseWaterRippleEffect requires a browser environment.');
        }
        const parent = options.parent ?? document.body;
        this.options = {
            ...DEFAULT_OPTIONS,
            ...options,
            boot: {
                ...DEFAULT_OPTIONS.boot,
                ...(options.boot ?? {}),
            },
            parent,
        };
        this.systemEnabled = this.options.enabled;
        this.requestedVisible = this.options.boot.startVisible;
        this.inputEnabled = this.options.boot.startInteractive;
        this.bootHoldActive = this.options.boot.deferUntilReveal;
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        try {
            window.addEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.addEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        this.scene = new THREE.Scene();
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: false,
            powerPreference: 'high-performance',
            premultipliedAlpha: true,
        });
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.options.pixelRatioCap));
        this.domElement = this.renderer.domElement;
        this.domElement.dataset.jamosCursorOwner = "browser-web-ripple";
        this.domElement.classList.add("jamos-browser-cursor-ripple");
        this.domElement.style.position = this.options.parent === document.body ? 'fixed' : 'absolute';
        this.domElement.style.inset = '0';
        this.domElement.style.width = '100%';
        this.domElement.style.height = '100%';
        this.domElement.style.display = 'block';
        this.domElement.style.opacity = '0';
        this.domElement.style.pointerEvents = 'none';
        this.domElement.style.zIndex = String(this.options.zIndex);
        this.domElement.style.background = 'transparent';
        this.domElement.style.willChange = 'opacity';
        this.material = new THREE.ShaderMaterial({
            vertexShader: FULLSCREEN_VERTEX_SHADER,
            fragmentShader: FULLSCREEN_FRAGMENT_SHADER,
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 },
                uResolution: { value: new THREE.Vector2(1, 1) },
                uGlobalOpacity: { value: this.options.opacity },
                uIdleStrength: { value: this.options.idleStrength },
                uClickLife: { value: this.options.clickLife },
                uDragLife: { value: this.options.dragLife },
                uRippleScale: { value: this.options.rippleScale },
                uPrimaryColor: { value: new THREE.Color(this.options.primaryColor) },
                uSecondaryColor: { value: new THREE.Color(this.options.secondaryColor) },
                uClickRipples: { value: this.clickRipples },
                uDragRipples: { value: this.dragRipples },
                uLensExclusion: { value: new THREE.Vector4(0.5, 0.5, 0.0, 0.0) },
                uLensSoftness: { value: 0.0035 },
            },
        });
        const geometry = new THREE.PlaneGeometry(2, 2, 1, 1);
        this.quad = new THREE.Mesh(geometry, this.material);
        this.quad.frustumCulled = false;
        this.scene.add(this.quad);
        if (this.options.parent !== document.body) {
            const computed = window.getComputedStyle(this.options.parent);
            if (computed.position === 'static') {
                this.options.parent.style.position = 'relative';
            }
        }
        this.options.parent.appendChild(this.domElement);
        this.refreshBounds();
        this.setSize(this.bounds.width, this.bounds.height);
        this.bindEvents();
        this.syncPresentation();
        this.renderFrame(0);
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    setPass66DOMPresenterPaused(paused, reason = '') {
        if (this.pass66DomPresenterPaused === paused)
            return;
        this.pass66DomPresenterPaused = paused;
        if (paused) {
            this.pointerIsDown = false;
            this.activePointerId = null;
            this.clearRipples();
            this.stopLoop();
            this.syncPresentation();
            try {
                this.domElement.dataset.jamosPass66Paused = 'true';
            }
            catch { }
        }
        else {
            try {
                delete this.domElement.dataset.jamosPass66Paused;
            }
            catch { }
            ;
            this.syncPresentation();
            if (this.shouldAnimate())
                this.startLoop();
        }
        try {
            console.debug('[DOMPresenterPause] MouseWaterRippleEffect ' + (paused ? 'paused' : 'resumed'), { reason });
        }
        catch { }
    }
    releaseBrowserPresenterForImmersive(reason = 'immersive-entry') { this.setPass66DOMPresenterPaused(true, reason); }
    resumeBrowserPresenterAfterImmersive(reason = 'immersive-exit') { this.setPass66DOMPresenterPaused(false, reason); }
    setEnabled(enabled) {
        const next = !!enabled;
        if (this.systemEnabled === next)
            return;
        this.systemEnabled = next;
        if (!next) {
            this.pointerIsDown = false;
            this.activePointerId = null;
            this.stopLoop();
        }
        this.syncPresentation();
        if (next && this.shouldAnimate()) {
            this.startLoop();
        }
    }
    setVisible(visible) {
        this.requestedVisible = !!visible;
        if (!this.isEffectivelyVisible()) {
            this.pointerIsDown = false;
            this.activePointerId = null;
            this.stopLoop();
        }
        this.syncPresentation();
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    setInteractionEnabled(enabled) {
        this.inputEnabled = !!enabled;
        if (!this.isInputActive()) {
            this.pointerIsDown = false;
            this.activePointerId = null;
        }
    }
    setBootHoldActive(active) {
        const next = !!active;
        if (this.bootHoldActive === next)
            return;
        this.bootHoldActive = next;
        if (this.revealTimer !== null) {
            window.clearTimeout(this.revealTimer);
            this.revealTimer = null;
        }
        if (next) {
            this.pointerIsDown = false;
            this.activePointerId = null;
            this.stopLoop();
        }
        this.syncPresentation();
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    revealAfterBootFade(durationMs = 700, onComplete) {
        this.bootHoldActive = false;
        this.syncPresentation();
        if (!this.systemEnabled || !this.requestedVisible) {
            this.inputEnabled = true;
            onComplete?.();
            return;
        }
        const duration = Math.max(0, durationMs | 0);
        this.inputEnabled = false;
        this.domElement.style.display = 'block';
        this.domElement.style.opacity = '0';
        this.domElement.style.transition = `opacity ${duration}ms ease`;
        requestAnimationFrame(() => {
            if (!this.disposed) {
                this.domElement.style.opacity = '1';
            }
        });
        const finish = () => {
            this.revealTimer = null;
            this.domElement.style.transition = '';
            this.inputEnabled = true;
            onComplete?.();
            if (this.shouldAnimate()) {
                this.startLoop();
            }
        };
        if (duration <= 0) {
            finish();
            return;
        }
        this.revealTimer = window.setTimeout(finish, duration);
    }
    isEffectivelyVisible() {
        return this.systemEnabled && this.requestedVisible && !this.bootHoldActive && !this.xrModeActive;
    }
    setOpacity(opacity) {
        this.material.uniforms.uGlobalOpacity.value = THREE.MathUtils.clamp(opacity, 0, 1);
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    setIdleStrength(strength) {
        this.material.uniforms.uIdleStrength.value = Math.max(0, strength);
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    setClickLife(seconds) {
        this.material.uniforms.uClickLife.value = Math.max(0.01, seconds);
        this.recomputeActiveRippleDeadline();
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    setDragLife(seconds) {
        this.material.uniforms.uDragLife.value = Math.max(0.01, seconds);
        this.recomputeActiveRippleDeadline();
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    setRippleScale(scale) {
        this.material.uniforms.uRippleScale.value = THREE.MathUtils.clamp(scale, 0.05, 1.0);
        if (this.shouldAnimate()) {
            this.startLoop();
        }
        else if (this.isEffectivelyVisible()) {
            this.renderFrame(this.clock.running ? this.clock.getElapsedTime() : 0);
        }
    }
    setColors(primary, secondary) {
        this.material.uniforms.uPrimaryColor.value.set(primary);
        this.material.uniforms.uSecondaryColor.value.set(secondary);
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    setCursorMode(mode) {
        this.cursorMode = mode;
    }
    setMagnifierLens(centerX, centerY, exclusionRadiusPx, rimRadiusPx) {
        this.magnifierLens.active = true;
        this.magnifierLens.centerX = Number.isFinite(centerX) ? centerX : this.magnifierLens.centerX;
        this.magnifierLens.centerY = Number.isFinite(centerY) ? centerY : this.magnifierLens.centerY;
        this.magnifierLens.exclusionRadiusPx = Math.max(0, exclusionRadiusPx || 0);
        this.magnifierLens.rimRadiusPx = Math.max(this.magnifierLens.exclusionRadiusPx, rimRadiusPx ?? exclusionRadiusPx);
        this.syncLensUniform();
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    clearMagnifierLens() {
        if (!this.magnifierLens.active && this.material.uniforms.uLensExclusion.value.w === 0)
            return;
        this.magnifierLens.active = false;
        this.material.uniforms.uLensExclusion.value.set(0.5, 0.5, 0.0, 0.0);
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    resize() {
        this.refreshBounds();
        this.setSize(this.bounds.width, this.bounds.height);
        this.syncLensUniform();
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    }
    triggerClickRipple(clientX, clientY, strength = this.options.clickStrength) {
        if (!this.isEffectivelyVisible())
            return;
        if (this.cursorMode === 'magnifier' && this.magnifierLens.active) {
            this.spawnMagnifierClickRing(strength);
            this.startLoop();
            return;
        }
        const normalized = this.clientToNormalized(clientX, clientY);
        if (!normalized)
            return;
        this.spawnClickRipple(normalized.x, normalized.y, strength);
        this.startLoop();
    }
    triggerDragRipple(clientX, clientY, strength = this.options.dragStrength) {
        if (!this.isEffectivelyVisible())
            return;
        if (this.cursorMode === 'magnifier' && this.magnifierLens.active) {
            this.spawnMagnifierDragWake(this.lastPointerX, this.lastPointerY, clientX, clientY, strength);
            this.startLoop();
            return;
        }
        const normalized = this.clientToNormalized(clientX, clientY);
        if (!normalized)
            return;
        this.spawnDragRipple(normalized.x, normalized.y, strength);
        this.startLoop();
    }
    triggerDragRipplePath(fromX, fromY, toX, toY, strength = this.options.dragStrength) {
        if (!this.isEffectivelyVisible())
            return;
        const dx = toX - fromX;
        const dy = toY - fromY;
        const distance = Math.hypot(dx, dy);
        if (distance < 0.001)
            return;
        if (this.cursorMode === 'magnifier' && this.magnifierLens.active) {
            const step = Math.max(8, this.options.trailStepPx);
            if (distance <= step) {
                this.spawnMagnifierDragWake(fromX, fromY, toX, toY, strength);
                this.startLoop();
                return;
            }
            const invDistance = 1 / distance;
            for (let traveled = step; traveled <= distance; traveled += step) {
                const prevT = Math.max(0, (traveled - step) * invDistance);
                const t = traveled * invDistance;
                this.spawnMagnifierDragWake(fromX + dx * prevT, fromY + dy * prevT, fromX + dx * t, fromY + dy * t, strength);
            }
            this.startLoop();
            return;
        }
        const step = Math.max(4, this.options.trailStepPx);
        if (distance <= step) {
            const normalized = this.clientToNormalized(toX, toY);
            if (normalized) {
                this.spawnDragRipple(normalized.x, normalized.y, strength);
                this.startLoop();
            }
            return;
        }
        const invDistance = 1 / distance;
        let spawned = false;
        for (let traveled = step; traveled <= distance; traveled += step) {
            const t = traveled * invDistance;
            const normalized = this.clientToNormalized(fromX + dx * t, fromY + dy * t);
            if (!normalized)
                continue;
            this.spawnDragRipple(normalized.x, normalized.y, strength);
            spawned = true;
        }
        if (spawned) {
            this.startLoop();
        }
    }
    clearRipples() {
        this.activeRipplesUntil = 0;
        for (let i = 0; i < this.clickRipples.length; i++) {
            this.clickRipples[i].set(0.5, 0.5, -1000, 0);
        }
        for (let i = 0; i < this.dragRipples.length; i++) {
            this.dragRipples[i].set(0.5, 0.5, -1000, 0);
        }
        const now = this.clock.running ? this.clock.getElapsedTime() : 0;
        this.material.uniforms.uTime.value = now;
        this.renderFrame(now);
    }
    dispose() {
        if (this.disposed)
            return;
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        this.disposed = true;
        try {
            window.removeEventListener('jamos:dom-presenter-pause', this.pass66DomPresenterPauseBound);
        }
        catch { }
        try {
            window.removeEventListener('jamos:dom-presenter-resume', this.pass66DomPresenterResumeBound);
        }
        catch { }
        if (this.revealTimer !== null) {
            window.clearTimeout(this.revealTimer);
            this.revealTimer = null;
        }
        this.unbindEvents();
        this.stopLoop();
        this.scene.remove(this.quad);
        this.quad.geometry.dispose();
        this.material.dispose();
        this.renderer.dispose();
        this.domElement.remove();
    }
    bindEvents() {
        window.addEventListener('resize', this.handleResize, { passive: true });
        window.addEventListener('scroll', this.handleResize, { passive: true });
        document.addEventListener('visibilitychange', this.handleVisibilityChange, { passive: true });
        if (this.options.inputMode === 'global') {
            window.addEventListener('pointerdown', this.handlePointerDown, { passive: true });
            window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
            window.addEventListener('pointerup', this.handlePointerUp, { passive: true });
            window.addEventListener('pointercancel', this.handlePointerUp, { passive: true });
        }
    }
    unbindEvents() {
        window.removeEventListener('resize', this.handleResize);
        window.removeEventListener('scroll', this.handleResize);
        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
        if (this.options.inputMode === 'global') {
            window.removeEventListener('pointerdown', this.handlePointerDown);
            window.removeEventListener('pointermove', this.handlePointerMove);
            window.removeEventListener('pointerup', this.handlePointerUp);
            window.removeEventListener('pointercancel', this.handlePointerUp);
        }
    }
    syncPresentation() {
        const visible = this.isEffectivelyVisible();
        this.domElement.style.display = visible ? 'block' : 'none';
        this.domElement.style.opacity = visible ? '1' : '0';
    }
    isInputActive() {
        return this.systemEnabled && this.inputEnabled && !this.bootHoldActive && !this.xrModeActive && !this.pass66DomPresenterPaused && !pass66WaterRippleOwnerPaused();
    }
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        if (active) {
            this.pointerIsDown = false;
            this.activePointerId = null;
            this.stopLoop();
            this.clearRipples();
        }
        this.syncPresentation();
        if (!active && this.shouldAnimate())
            this.startLoop();
    }
    shouldAnimate() {
        if (this.pass66DomPresenterPaused || pass66WaterRippleOwnerPaused())
            return false;
        if (!this.isEffectivelyVisible())
            return false;
        if (this.options.alwaysAnimateIdle)
            return true;
        if (this.pointerIsDown)
            return true;
        const now = this.clock.running ? this.clock.getElapsedTime() : 0;
        return this.hasActiveRipples(now);
    }
    handleResize = () => {
        this.resize();
    };
    handleVisibilityChange = () => {
        if (document.hidden) {
            this.stopLoop();
            return;
        }
        if (this.shouldAnimate()) {
            this.startLoop();
        }
    };
    handlePointerDown = (event) => {
        switch (jamosInteractionSurface.ownsKeyboard(event)) { case true: return; }
        if (!this.isInputActive() || this.disposed)
            return;
        if (!event.isPrimary)
            return;
        if (this.options.primaryPointerOnly && event.pointerType !== 'touch' && event.button !== 0)
            return;
        this.pointerIsDown = true;
        this.activePointerId = event.pointerId;
        this.lastPointerX = event.clientX;
        this.lastPointerY = event.clientY;
        this.triggerClickRipple(event.clientX, event.clientY, this.options.clickStrength);
    };
    handlePointerMove = (event) => {
        switch (jamosInteractionSurface.ownsKeyboard(event)) { case true: return; }
        if (!this.isInputActive() || this.disposed || !this.pointerIsDown)
            return;
        if (this.activePointerId !== null && event.pointerId !== this.activePointerId)
            return;
        const fromX = this.lastPointerX;
        const fromY = this.lastPointerY;
        const toX = event.clientX;
        const toY = event.clientY;
        this.triggerDragRipplePath(fromX, fromY, toX, toY, this.options.dragStrength);
        this.lastPointerX = toX;
        this.lastPointerY = toY;
    };
    handlePointerUp = (event) => {
        if (this.activePointerId !== null && event.pointerId !== this.activePointerId)
            return;
        this.pointerIsDown = false;
        this.activePointerId = null;
    };
    refreshBounds() {
        if (this.options.parent === document.body) {
            this.bounds = new DOMRect(0, 0, window.innerWidth, window.innerHeight);
            return;
        }
        this.bounds = this.options.parent.getBoundingClientRect();
    }
    setSize(width, height) {
        const safeWidth = Math.max(1, Math.floor(width));
        const safeHeight = Math.max(1, Math.floor(height));
        if (safeWidth === this.lastWidth && safeHeight === this.lastHeight) {
            return;
        }
        this.lastWidth = safeWidth;
        this.lastHeight = safeHeight;
        const pixelRatio = Math.min(window.devicePixelRatio || 1, this.options.pixelRatioCap);
        if (pixelRatio !== this.lastPixelRatio) {
            this.lastPixelRatio = pixelRatio;
            this.renderer.setPixelRatio(pixelRatio);
        }
        this.renderer.setSize(safeWidth, safeHeight, false);
        this.material.uniforms.uResolution.value.set(safeWidth, safeHeight);
        this.material.uniforms.uLensSoftness.value = this.options.magnifierExclusionSoftnessPx / Math.max(1, safeHeight);
    }
    clientToNormalized(clientX, clientY) {
        const rect = this.bounds;
        if (rect.width <= 0 || rect.height <= 0)
            return null;
        const localX = (clientX - rect.left) / rect.width;
        const localY = (clientY - rect.top) / rect.height;
        if (localX < 0 || localX > 1 || localY < 0 || localY > 1) {
            return null;
        }
        return {
            x: localX,
            y: 1 - localY,
        };
    }
    syncLensUniform() {
        const uniform = this.material.uniforms.uLensExclusion.value;
        if (!this.magnifierLens.active) {
            uniform.set(0.5, 0.5, 0.0, 0.0);
            return;
        }
        const normalized = this.clientToNormalized(this.magnifierLens.centerX, this.magnifierLens.centerY);
        if (!normalized) {
            uniform.set(0.5, 0.5, 0.0, 0.0);
            return;
        }
        const radiusNorm = this.magnifierLens.exclusionRadiusPx / Math.max(1, this.bounds.height);
        uniform.set(normalized.x, normalized.y, radiusNorm, 1.0);
    }
    spawnClickRipple(x, y, strength, startTime = this.getTime()) {
        const ripple = this.clickRipples[this.clickWriteIndex];
        ripple.set(x, y, startTime, Math.max(0, strength));
        this.clickWriteIndex = (this.clickWriteIndex + 1) % this.clickRipples.length;
        this.activeRipplesUntil = Math.max(this.activeRipplesUntil, startTime + this.material.uniforms.uClickLife.value);
    }
    spawnDragRipple(x, y, strength, startTime = this.getTime()) {
        const ripple = this.dragRipples[this.dragWriteIndex];
        ripple.set(x, y, startTime, Math.max(0, strength));
        this.dragWriteIndex = (this.dragWriteIndex + 1) % this.dragRipples.length;
        this.activeRipplesUntil = Math.max(this.activeRipplesUntil, startTime + this.material.uniforms.uDragLife.value);
    }
    spawnMagnifierClickRing(strength) {
        const emitterCount = Math.max(4, this.options.magnifierClickEmitters | 0);
        const startTime = this.getTime();
        const radiusPx = Math.max(this.magnifierLens.exclusionRadiusPx + 2, this.magnifierLens.rimRadiusPx);
        const perEmitterStrength = Math.max(0, strength) * 0.18;
        for (let i = 0; i < emitterCount; i++) {
            const angle = (i / emitterCount) * Math.PI * 2.0;
            const clientX = this.magnifierLens.centerX + Math.cos(angle) * radiusPx;
            const clientY = this.magnifierLens.centerY + Math.sin(angle) * radiusPx;
            const normalized = this.clientToNormalized(clientX, clientY);
            if (!normalized)
                continue;
            const falloff = (i % 2 === 0) ? 1.0 : 0.9;
            this.spawnClickRipple(normalized.x, normalized.y, perEmitterStrength * falloff, startTime);
        }
    }
    spawnMagnifierDragWake(fromX, fromY, toX, toY, strength) {
        const moveX = toX - fromX;
        const moveY = toY - fromY;
        const moveLen = Math.hypot(moveX, moveY);
        if (moveLen < 0.001)
            return;
        const emitterCount = Math.max(3, this.options.magnifierDragEmitters | 0);
        const backAngle = Math.atan2(-moveY, -moveX);
        const radiusPx = Math.max(this.magnifierLens.exclusionRadiusPx + 2, this.magnifierLens.rimRadiusPx);
        const startTime = this.getTime();
        for (let i = 0; i < emitterCount; i++) {
            const spread = emitterCount === 1 ? 0 : (i / (emitterCount - 1) - 0.5) * 1.15;
            const angle = backAngle + spread;
            const clientX = this.magnifierLens.centerX + Math.cos(angle) * radiusPx;
            const clientY = this.magnifierLens.centerY + Math.sin(angle) * radiusPx;
            const normalized = this.clientToNormalized(clientX, clientY);
            if (!normalized)
                continue;
            const centerBias = 1.0 - Math.min(1.0, Math.abs(spread) / 0.575) * 0.35;
            this.spawnDragRipple(normalized.x, normalized.y, Math.max(0, strength) * 0.42 * centerBias, startTime);
        }
    }
    getTime() {
        if (!this.clock.running) {
            this.clock.start();
        }
        return this.clock.getElapsedTime();
    }
    startLoop() {
        if (this.disposed || this.running || !this.shouldAnimate())
            return;
        this.running = true;
        if (!this.clock.running) {
            this.clock.start();
        }
        this.raf = requestAnimationFrame(this.animate);
    }
    stopLoop() {
        this.running = false;
        if (this.raf) {
            cancelAnimationFrame(this.raf);
            this.raf = 0;
        }
    }
    hasActiveRipples(currentTime) {
        return currentTime < this.activeRipplesUntil;
    }
    recomputeActiveRippleDeadline() {
        let deadline = 0;
        const clickLife = this.material.uniforms.uClickLife.value;
        const dragLife = this.material.uniforms.uDragLife.value;
        for (let i = 0; i < this.clickRipples.length; i++) {
            const ripple = this.clickRipples[i];
            if (ripple.w > 0) {
                deadline = Math.max(deadline, ripple.z + clickLife);
            }
        }
        for (let i = 0; i < this.dragRipples.length; i++) {
            const ripple = this.dragRipples[i];
            if (ripple.w > 0) {
                deadline = Math.max(deadline, ripple.z + dragLife);
            }
        }
        this.activeRipplesUntil = deadline;
    }
    animate = () => {
        this.raf = 0;
        if (!this.running || this.disposed || this.pass66DomPresenterPaused || pass66WaterRippleOwnerPaused()) {
            this.running = false;
            return;
        }
        const elapsed = this.clock.getElapsedTime();
        this.renderFrame(elapsed);
        if (this.shouldAnimate()) {
            this.raf = requestAnimationFrame(this.animate);
            return;
        }
        this.running = false;
    };
    renderFrame(elapsed) {
        this.syncLensUniform();
        this.material.uniforms.uTime.value = elapsed;
        this.renderer.render(this.scene, this.camera);
    }
}
