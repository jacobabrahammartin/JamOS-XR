/**
 * AgentScanningShield.ts (V2)
 * A sophisticated, non-interactive holographic scanner overlay for the currently "armed" card
 * while the Autonomous Agent INIT countdown is running.
 *
 * Key features:
 * - Phantom mesh: raycast is nullified so it can never block interaction.
 * - Ping-pong scanline (sine) + directional trailing (cosine derivative).
 * - Holographic quantized pixel trails (floor UV grid) while keeping leading edge sharp.
 * - SDF rounded-rect masking to perfectly clip any overscan/bleed.
 * - O(1): exactly one mesh + shader (no extra colliders, no per-card physics).
 * - [NEW] Auto-Gating: Listens to "jamos:agent-mode-change" to ensure it NEVER renders
 * unless the Autonomous Agent is actually active.
 */
import * as THREE from "three";
import { JamOSLocator } from "../JamOSLocator.js";
/**
 * TUNING NOTE:
 * Your cards have rounded corners — tune cornerRadius to match the silhouette.
 * Typical ranges (in this shader's centered-space units):
 * - subtle rounding: 0.06–0.08
 * - medium rounding: 0.085–0.10
 * - very round:     0.11–0.14
 * maskFeather controls the softness of the clip edge (0.015–0.03).
 */
const DEFAULT_STYLE = {
    color: "#00E9FF",
    speed: 1.05,
    beamWidth: 0.018,
    trailLen: 0.33,
    glow: 1.55,
    pulseFreq: 3.2,
    pulseAmp: 0.28,
    pixelsX: 70,
    pixelsY: 46,
    noiseThreshold: 0.54,
    cornerRadius: 0.09,
    maskFeather: 0.02,
    shimmer: 0.11,
    overscanScale: 1.0,
};
// ============================================================================
// CYBER-SCAN SHADER
// ============================================================================
const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec3  uColor;
  uniform float uAspectRatio; // width / height

  uniform float uSpeed;
  uniform float uBeamWidth;
  uniform float uTrailLen;

  uniform float uGlow;
  uniform float uPulseFreq;
  uniform float uPulseAmp;

  uniform float uPixelsX;
  uniform float uPixelsY;
  uniform float uNoiseThreshold;

  uniform float uCornerRadius;
  uniform float uMaskFeather;

  uniform float uShimmer;

  varying vec2 vUv;

  // Pseudo-random for holographic noise
  float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
  }

  // Signed Distance Function for Rounded Box
  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    vec2 uv = vUv;

    // Scanner Movement: sine ping-pong 0..1
    float omega = 6.2831853 * uSpeed;  // cycles/sec -> radians/sec
    float rawSine = sin(uTime * omega);
    float scanY = rawSine * 0.5 + 0.5;

    // Direction (derivative): cos positive=up, negative=down
    float dir = cos(uTime * omega);

    // Beam distance
    float dist = uv.y - scanY;

    // Leading edge: thin bright line (sharp)
    float beam = 1.0 - smoothstep(0.0, uBeamWidth, abs(dist));

    // Directional trail region
    float inTrail = 0.0;
    if (dir > 0.0) {
      // moving up → trail below (dist < 0)
      if (dist < 0.0 && dist > -uTrailLen) {
        inTrail = 1.0 - (abs(dist) / uTrailLen);
      }
    } else {
      // moving down → trail above (dist > 0)
      if (dist > 0.0 && dist < uTrailLen) {
        inTrail = 1.0 - (abs(dist) / uTrailLen);
      }
    }

    // Quantized grid for pixel trails (keep the leading edge sharp)
    vec2 px = vec2(uPixelsX, uPixelsY);
    vec2 g = floor(uv * px) / px;

    // Time-varying noise for pixels
    float n = random(g + floor(uTime * 10.0));
    float pix = step(uNoiseThreshold, n); // 0/1

    float trailPix = inTrail * pix;

    // Pixel edge "wave" band at the far edge of the trail (doesn't bend the scanline)
    float edgeY = (dir > 0.0) ? (scanY - uTrailLen) : (scanY + uTrailLen);
    float edgeBand = 1.0 - smoothstep(0.0, 0.055, abs(uv.y - edgeY));
    float edgeNoise = step(0.70, random(g * 1.7 + vec2(floor(uTime * 6.0), floor(uTime * 3.0))));
    float edgeWave = edgeBand * edgeNoise * inTrail;

    // Pulse brightness
    float pulse = 1.0 + uPulseAmp * sin(uTime * 6.2831853 * uPulseFreq);

    // Subtle hologram shimmer (very faint)
    float sh = (random(vec2(g.x, floor(uTime * 30.0))) - 0.5) * uShimmer;

    // Compose intensity
    float intensity = 0.0;
    intensity += beam * (1.0 * uGlow);
    intensity += trailPix * (0.55 * uGlow);
    intensity += edgeWave * (0.42 * uGlow);
    intensity += sh * (0.25 + 0.75 * inTrail);

    intensity *= pulse;

    // SDF Masking with rounded corners
    // Map UV (0..1) to centered coords (-1..1) and correct X by aspect ratio.
    vec2 centered = (uv - 0.5) * 2.0;
    centered.x *= uAspectRatio;

    // Box half-extents: slightly smaller than full plane so "overscan" can bleed but gets clipped.
    vec2 halfSize = vec2(uAspectRatio, 1.0) * 0.995;
    float d = sdRoundedBox(centered, halfSize, uCornerRadius);

    float alpha = 1.0 - smoothstep(0.0, uMaskFeather, d);
    alpha = clamp(alpha, 0.0, 1.0);

    vec3 col = uColor * intensity;
    gl_FragColor = vec4(col, intensity * alpha);
  }
`;
export class AgentScanningShield {
    rail;
    root = new THREE.Group();
    mesh;
    style = { ...DEFAULT_STYLE };
    targetIndex = null;
    targetPlane = null;
    isVisible = false;
    // Track what type of surface we are currently attached to.
    _targetKind = null;
    // New Gating Logic
    _agentActive = false;
    _cachedIndex = null;
    _cachedTimelineKey = null;
    // Timed scanning window: scan only when arriving at a NEW target.
    _scanUntilMs = 0;
    _lastArmedKey = null;
    // Rail/grid carousel scan time
    _minScanMs = 3000;
    _maxScanMs = 5000;
    // Timeline cards/pills scan time (half of rail duration, per design request)
    _timelineMinScanMs = 1500;
    _timelineMaxScanMs = 2500;
    _tmpScale = new THREE.Vector3();
    abortController = null;
    uniforms = {
        uTime: { value: 0.0 },
        uColor: { value: new THREE.Color(DEFAULT_STYLE.color) },
        uAspectRatio: { value: 1.0 },
        uSpeed: { value: DEFAULT_STYLE.speed },
        uBeamWidth: { value: DEFAULT_STYLE.beamWidth },
        uTrailLen: { value: DEFAULT_STYLE.trailLen },
        uGlow: { value: DEFAULT_STYLE.glow },
        uPulseFreq: { value: DEFAULT_STYLE.pulseFreq },
        uPulseAmp: { value: DEFAULT_STYLE.pulseAmp },
        uPixelsX: { value: DEFAULT_STYLE.pixelsX },
        uPixelsY: { value: DEFAULT_STYLE.pixelsY },
        uNoiseThreshold: { value: DEFAULT_STYLE.noiseThreshold },
        uCornerRadius: { value: DEFAULT_STYLE.cornerRadius },
        uMaskFeather: { value: DEFAULT_STYLE.maskFeather },
        uShimmer: { value: DEFAULT_STYLE.shimmer },
    };
    constructor(rail) {
        this.rail = rail;
        const mat = new THREE.ShaderMaterial({
            uniforms: this.uniforms,
            vertexShader: VERTEX_SHADER,
            fragmentShader: FRAGMENT_SHADER,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthTest: false,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const geo = new THREE.PlaneGeometry(1, 1);
        this.mesh = new THREE.Mesh(geo, mat);
        // Always draw on top
        this.mesh.renderOrder = 9999;
        this.mesh.frustumCulled = false;
        // Phantom interaction: never allow raycaster to "see" this mesh
        this.mesh.raycast = () => { };
        // Tiny Z lift to avoid z-fighting with card content
        this.mesh.position.set(0, 0, 0.04);
        this.root.visible = false;
        this.root.add(this.mesh);
        // BINDING: Listen for global agent state changes
        this.bindToAgentState();
    }
    bindToAgentState() {
        if (typeof window === "undefined")
            return;
        this.abortController?.abort();
        this.abortController = new AbortController();
        // When the agent wakes up or goes to sleep, we toggle our permission to render.
        window.addEventListener("jamos:agent-mode-change", (ev) => {
            const active = !!ev?.detail?.active;
            this._agentActive = active;
            if (this._agentActive) {
                // Agent woke up: restore the most recent visual target if available.
                if (this._cachedTimelineKey) {
                    this.setTimelineTargetByKey(this._cachedTimelineKey);
                    return;
                }
                if (this._cachedIndex !== null) {
                    this.setTargetIndex(this._cachedIndex);
                }
            }
            else {
                // Agent slept: force hide immediately (keep caches for resume on next wake)
                // Reset the armed key so waking on the same target can re-arm a fresh scan window.
                this._lastArmedKey = null;
                this.hide();
            }
        }, { signal: this.abortController.signal });
        // When the Agent selects a card, it broadcasts a visual sync event.
        // Arm the scanner on the rail/grid card (timed window will auto-hide).
        window.addEventListener("jamos:fake-card-hover", (ev) => {
            const navMode = String(JamOSLocator.get("agentNavMode") ?? "");
            if (navMode === "timeline")
                return; // suppress rail scans during timeline tours
            const idx = (ev && ev.detail && typeof ev.detail.index === "number") ? Math.floor(ev.detail.index) : -1;
            if (idx >= 0)
                this.setTargetIndex(idx);
            else if (idx < 0 && this._targetKind === "rail")
                this.hide();
        }, { signal: this.abortController.signal });
        // Timeline visual sync (entry cards and year markers).
        window.addEventListener("jamos:fake-timeline-hover", (ev) => {
            const d = ev?.detail ?? {};
            if (d.clear) {
                if (this._targetKind === "timeline-entry" || this._targetKind === "timeline-year")
                    this.hide();
                return;
            }
            const year = (typeof d.year === "string" ? String(d.year).trim() : "");
            const idxRaw = (d.entryIndex ?? d.index);
            const idx = Number.isFinite(idxRaw) ? Math.floor(idxRaw) : -1;
            if (year)
                this.setTimelineTargetByKey(`year:${year}`);
            else if (idx >= 0)
                this.setTimelineTargetByKey(`entry:${idx}`);
        }, { signal: this.abortController.signal });
    }
    dispose() {
        this.abortController?.abort();
        this.abortController = null;
        this.hide();
    }
    setColor(color) {
        this.style.color = color;
        this.uniforms.uColor.value.set(color);
    }
    setStyle(partial) {
        this.style = { ...this.style, ...partial };
        this.uniforms.uColor.value.set(this.style.color);
        this.uniforms.uSpeed.value = this.style.speed;
        this.uniforms.uBeamWidth.value = this.style.beamWidth;
        this.uniforms.uTrailLen.value = this.style.trailLen;
        this.uniforms.uGlow.value = this.style.glow;
        this.uniforms.uPulseFreq.value = this.style.pulseFreq;
        this.uniforms.uPulseAmp.value = this.style.pulseAmp;
        this.uniforms.uPixelsX.value = this.style.pixelsX;
        this.uniforms.uPixelsY.value = this.style.pixelsY;
        this.uniforms.uNoiseThreshold.value = this.style.noiseThreshold;
        this.uniforms.uCornerRadius.value = this.style.cornerRadius;
        this.uniforms.uMaskFeather.value = this.style.maskFeather;
        this.uniforms.uShimmer.value = this.style.shimmer;
    }
    hide() {
        // Note: We intentionally do NOT clear cached targets, so we can resume if toggled back on.
        this.targetIndex = null;
        this.targetPlane = null;
        this._targetKind = null;
        // Restore base mask/profile uniforms so the next rail attach is deterministic even after a year-pill scan.
        this.uniforms.uCornerRadius.value = this.style.cornerRadius;
        this.uniforms.uMaskFeather.value = this.style.maskFeather;
        this.uniforms.uPixelsX.value = this.style.pixelsX;
        this.uniforms.uPixelsY.value = this.style.pixelsY;
        this.isVisible = false;
        this.root.visible = false;
        if (this.root.parent)
            this.root.parent.remove(this.root);
    }
    /** Called from main.ts: which index is currently "armed" (or null). */
    setTargetIndex(index) {
        this._cachedIndex = (index === null || index === undefined) ? null : Math.floor(index);
        if (this._cachedIndex !== null)
            this._cachedTimelineKey = null;
        // If nothing changed, just keep it synced.
        const next = (index === null || index === undefined) ? null : Math.floor(index);
        if (next === this.targetIndex && this.isVisible) {
            this.syncToTarget();
            return;
        }
        // GATE: If the autonomous agent is NOT running, the shield must NEVER show.
        if (!this._agentActive) {
            this.hide();
            return;
        }
        if (index === null || index === undefined) {
            this.hide();
            return;
        }
        const i = Math.floor(index);
        const plane = this.rail.getCardPlane(i);
        const group = this.rail.getCardGroup(i);
        if (!plane || !group) {
            this.hide();
            return;
        }
        if (!this.armScanWindow(`rail:${i}`, false))
            return;
        this.attachToTarget(plane, group, "rail");
        this.targetIndex = i;
        this.isVisible = true;
        this.root.visible = true;
        // Initial sync
        this.syncToTarget();
    }
    setTimelineTargetByKey(key) {
        this._cachedTimelineKey = key;
        this._cachedIndex = null;
        if (!this._agentActive) {
            this.hide();
            return;
        }
        const tl = JamOSLocator.get("timeline3D") || null;
        if (!tl) {
            this.hide();
            return;
        }
        let plane = null;
        let group = null;
        let kind = "timeline-entry";
        const isPlaneMesh = (m) => {
            if (!m || typeof m !== "object")
                return false;
            const g = m.geometry;
            if (!g)
                return false;
            // Timeline3D uses PlaneGeometry for cards and year pills; be tolerant of subclasses / transpiled constructors.
            return !!g?.isBufferGeometry;
        };
        try {
            if (key.startsWith("entry:")) {
                const idx = Math.floor(Number(key.slice(6)));
                if (!Number.isFinite(idx) || idx < 0) {
                    this.hide();
                    return;
                }
                // Preferred explicit API (if present)
                if (typeof tl.getEntryScanTarget === "function") {
                    const t = tl.getEntryScanTarget(idx);
                    plane = isPlaneMesh(t?.mesh) ? t.mesh : null;
                    group = (t?.group instanceof THREE.Group) ? t.group : (t?.group ?? null);
                }
                // Public-ish fallback APIs
                if (!plane || !group) {
                    if (!plane && typeof tl.getEntryPlane === "function") {
                        const p = tl.getEntryPlane(idx);
                        if (isPlaneMesh(p))
                            plane = p;
                    }
                    if (!group && typeof tl.getEntryGroup === "function") {
                        group = tl.getEntryGroup(idx) ?? null;
                    }
                }
                // Native Timeline3D internals fallback (workaround build)
                if (!plane || !group) {
                    const entry = Array.isArray(tl.entries) ? tl.entries[idx] : null;
                    const p = entry?.card ?? null;
                    const g = entry?.cardGroup ?? null;
                    if (!plane && isPlaneMesh(p))
                        plane = p;
                    if (!group && g)
                        group = g;
                }
                kind = "timeline-entry";
            }
            else if (key.startsWith("year:")) {
                const year = String(key.slice(5)).trim();
                if (!year) {
                    this.hide();
                    return;
                }
                // Preferred explicit API (if present)
                if (typeof tl.getYearScanTarget === "function") {
                    const t = tl.getYearScanTarget(year);
                    plane = isPlaneMesh(t?.mesh) ? t.mesh : null;
                    group = (t?.group instanceof THREE.Group) ? t.group : (t?.group ?? null);
                }
                // Public-ish fallback APIs
                if (!plane || !group) {
                    if (!plane && typeof tl.getYearPlane === "function") {
                        const p = tl.getYearPlane(year);
                        if (isPlaneMesh(p))
                            plane = p;
                    }
                    if (!group && typeof tl.getYearGroup === "function") {
                        group = tl.getYearGroup(year) ?? null;
                    }
                }
                // Native Timeline3D internals fallback (workaround build)
                if (!plane || !group) {
                    const ym = tl.yearMap;
                    const state = ym && typeof ym.get === "function" ? ym.get(year) : null;
                    const marker = state?.marker ?? null;
                    const p = marker?.badge ?? null;
                    const g = marker?.group ?? null;
                    if (!plane && isPlaneMesh(p))
                        plane = p;
                    if (!group && g)
                        group = g;
                }
                kind = "timeline-year";
            }
        }
        catch {
            plane = null;
            group = null;
        }
        if (!plane || !group) {
            this.hide();
            return;
        }
        if (!this.armScanWindow(key, true))
            return;
        this.attachToTarget(plane, group, kind);
        this.targetIndex = null; // timeline target
        this.isVisible = true;
        this.root.visible = true;
        this.syncToTarget();
    }
    armScanWindow(key, timeline) {
        // Only scan when arriving at a NEW target.
        if (this._lastArmedKey === key)
            return false;
        this._lastArmedKey = key;
        const nowMs = (typeof performance !== "undefined" ? performance.now() : Date.now());
        const minMs = timeline ? this._timelineMinScanMs : this._minScanMs;
        const maxMs = timeline ? this._timelineMaxScanMs : this._maxScanMs;
        const dur = minMs + Math.random() * Math.max(0, (maxMs - minMs));
        this._scanUntilMs = nowMs + dur;
        return true;
    }
    attachToTarget(plane, group, kind) {
        if (this.root.parent !== group) {
            if (this.root.parent)
                this.root.parent.remove(this.root);
            group.add(this.root);
        }
        if (this.mesh.geometry !== plane.geometry) {
            this.mesh.geometry = plane.geometry;
        }
        this.targetPlane = plane;
        this._targetKind = kind;
        this.applyTargetMaskProfile(kind, plane);
    }
    applyTargetMaskProfile(kind, plane) {
        // Start from the user's current configured style so rail/grid visuals stay exactly the same.
        this.uniforms.uCornerRadius.value = this.style.cornerRadius;
        this.uniforms.uMaskFeather.value = this.style.maskFeather;
        this.uniforms.uPixelsX.value = this.style.pixelsX;
        this.uniforms.uPixelsY.value = this.style.pixelsY;
        if (kind !== "timeline-year")
            return;
        // Timeline "year pills" are capsule-like, so push the rounded-rect mask toward a pill silhouette.
        let aspect = 2.4;
        try {
            const p = plane.geometry?.parameters;
            const w = Number.isFinite(p?.width) ? Number(p.width) : 0.55;
            const h = Number.isFinite(p?.height) ? Number(p.height) : 0.22;
            if (h > 0.0001)
                aspect = Math.max(1.0, w / h);
        }
        catch { }
        // In the shader's centered-space SDF, capsule ends need a radius close to the Y half-extent (~1.0).
        const pillRadius = THREE.MathUtils.clamp(0.84 + (Math.min(4.0, aspect) - 1.0) * 0.07, 0.84, 0.98);
        this.uniforms.uCornerRadius.value = pillRadius;
        this.uniforms.uMaskFeather.value = Math.max(this.style.maskFeather, 0.028);
        // Slightly coarser grid on tiny pills reads cleaner and conforms better visually.
        this.uniforms.uPixelsX.value = Math.max(32, Math.floor(this.style.pixelsX * 0.78));
        this.uniforms.uPixelsY.value = Math.max(14, Math.floor(this.style.pixelsY * 0.58));
    }
    /** Drive the shader animation (call each frame). */
    update(nowMs) {
        if (!this.isVisible)
            return;
        // End scan window
        if (nowMs > this._scanUntilMs) {
            this.hide();
            return;
        }
        this.uniforms.uTime.value = nowMs * 0.001;
        // Keep alignment tight even if the card animates
        this.syncToTarget();
    }
    syncToTarget() {
        if (!this.targetPlane)
            return;
        // Copy local transforms (we're parented to the same group as the plane)
        this.root.position.copy(this.targetPlane.position);
        this.root.quaternion.copy(this.targetPlane.quaternion);
        // Match the visible surface bounds.
        // Rail cards use the CardRail frame UV crop. Timeline targets use the whole mesh.
        let fx = 1.0;
        let fy = 1.0;
        if (this._targetKind === "rail") {
            try {
                const uv = this.rail.getCardFrameUvRect?.();
                if (uv && Number.isFinite(uv.u0) && Number.isFinite(uv.u1) && Number.isFinite(uv.v0) && Number.isFinite(uv.v1)) {
                    fx = Math.max(0.01, Math.abs(uv.u1 - uv.u0));
                    fy = Math.max(0.01, Math.abs(uv.v1 - uv.v0));
                }
            }
            catch { }
        }
        // Scale to the visible frame, then optional overscan (default 1.0).
        this._tmpScale.copy(this.targetPlane.scale);
        this._tmpScale.x *= fx;
        this._tmpScale.y *= fy;
        this._tmpScale.multiplyScalar(this.style.overscanScale);
        this.root.scale.copy(this._tmpScale);
        // Update aspect ratio uniform (width/height) based on geometry + scale
        const geo = this.mesh.geometry;
        let w = 1.0, h = 1.0;
        try {
            if (geo?.parameters?.width && geo?.parameters?.height) {
                w = geo.parameters.width * this._tmpScale.x;
                h = geo.parameters.height * this._tmpScale.y;
            }
            else {
                geo.computeBoundingBox?.();
                const bb = geo.boundingBox;
                if (bb) {
                    w = (bb.max.x - bb.min.x) * this._tmpScale.x;
                    h = (bb.max.y - bb.min.y) * this._tmpScale.y;
                }
            }
        }
        catch { }
        const aspect = (h > 0.0001) ? (w / h) : 1.0;
        this.uniforms.uAspectRatio.value = aspect;
    }
}
