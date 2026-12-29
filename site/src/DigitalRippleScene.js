import * as THREE from 'three';
import { createWelcomeOrbEntrance, sampleWelcomeOrbEntrance, welcomePresentationDelta } from "./WelcomeOrbEntrance.js?v=welcome-111";
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { applyXRDomVisibility, isXRPresentationMode, onXRPresentationModeChange } from "./XRModeHooks.js";
// Configuration tuned for "Round Digital Pool" aesthetic
const CONFIG = {
    colors: {
        bg: 0x000000,
        grid: new THREE.Color(0x00d9ff), // Bright Cyan
        gridDark: new THREE.Color(0x001133), // Deep Navy
        sphere: 0xffffff,
        particles: 0x44aaff // Blue-ish fragments
    },
    physics: {
        gravity: -35.0,
        floorHeight: 0.0,
        startHeight: 25.0,
        bounce: 0.25
    },
    particles: {
        count: 250, // Increased for more debris
        explosionForce: 18.0,
        decay: 0.94
    },
    grid: {
        radius: 45.0, // The size of the circular pool
        density: 0.8 // Space between lines
    }
};
// ─────────────────────────────────────────────────────────────────────────────
// ★ VERTEX SHADER: WAVE PHYSICS
// ─────────────────────────────────────────────────────────────────────────────
const GridVertexShader = `
varying vec3 vPos;
varying float vWaveHeight;
varying float vImpactIntensity; // New: Pass intensity to Fragment for pixel reverb
uniform float uTime;
uniform float uImpactTime;
uniform float uExitProgress;

void main() {
    vec3 pos = position;
    float dist = length(pos.xz);
    
    float wave = 0.0;
    float intensity = 0.0;

    // 1. IDLE "BREATHING"
    wave += sin(dist * 0.4 - uTime * 1.2) * 0.3;

    // 2. IMPACT PHYSICS (Multi-Layer Ripples)
    if (uImpactTime > 0.0) {
        float elapsed = uTime - uImpactTime;
        
        // A. LARGE: Primary Shockwave
        float shockSpeed = 25.0; 
        float shockLoc = elapsed * shockSpeed;
        float largeWave = sin(dist * 0.8 - elapsed * 10.0) * 4.0;
        
        // Mask: Restrict to moving ring
        float shockMask = smoothstep(shockLoc + 12.0, shockLoc, dist) * smoothstep(0.0, shockLoc, dist);
        
        // B. MEDIUM: Resonance Rings (Echoes)
        float medWave = sin(dist * 1.5 - elapsed * 8.0) * 1.5;
        float medMask = exp(-elapsed * 0.5) * smoothstep(shockLoc, 0.0, dist);

        // C. SMALL: Digital Jitter
        float noise = sin(dist * 5.0 - elapsed * 20.0) * cos(pos.x * 2.0) * 0.5;
        float smallMask = exp(-elapsed * 0.3);

        // Combine
        float primary = (largeWave * shockMask * exp(-elapsed * 1.5));
        wave += primary;
        wave += (medWave * medMask);
        wave += (noise * smallMask);
        
        // Calculate raw intensity for the fragment shader (Reverberation strength)
        intensity = abs(primary) + abs(medWave * medMask) + abs(noise * smallMask);
    }
    
    // 3. EXIT VORTEX
    if (uExitProgress > 0.0) {
        float falloff = smoothstep(0.0, 1.0, uExitProgress);
        wave -= 60.0 * falloff * exp(-dist * 0.08);
    }

    pos.y += wave;
    vWaveHeight = wave;
    vImpactIntensity = intensity; // Pass to fragment
    vPos = pos;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;
// ─────────────────────────────────────────────────────────────────────────────
// ★ FRAGMENT SHADER: PIXEL REVERBERATION
// ─────────────────────────────────────────────────────────────────────────────
const GridFragmentShader = `
varying vec3 vPos;
varying float vWaveHeight;
varying float vImpactIntensity; // Received from Vertex
uniform vec3 uColor;
uniform vec3 uColorDark;
uniform float uTime;
uniform float uImpactTime;
uniform float uExitProgress;
uniform float uPoolRadius;

// Anti-aliased grid lines
float grid(vec2 uv, float width) {
    vec2 grid = abs(fract(uv - 0.5) - 0.5) / fwidth(uv);
    float line = min(grid.x, grid.y);
    return 1.0 - min(line, 1.0);
}

// Pseudo-random noise for Pixel Glitch
float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
}

void main() {
    float dist = length(vPos.xz);
    
    // 1. CIRCULAR MASK (The Pool)
    float edgeWidth = 5.0;
    float poolMask = 1.0 - smoothstep(uPoolRadius - edgeWidth, uPoolRadius, dist);
    // Glowing Rim
    float rim = smoothstep(uPoolRadius - edgeWidth, uPoolRadius - 1.0, dist) * poolMask;
    
    if (poolMask <= 0.01) discard;

    // 2. GRID PATTERN
    float g = grid(vPos.xz * 0.4, 0.05); 
    
    // ─────────────────────────────────────────────────────────────────────────────
    // ★ PIXEL REVERBERATION LOGIC
    // ─────────────────────────────────────────────────────────────────────────────
    // We increase noise density and brightness based on 'vImpactIntensity'
    // This makes the grid "shatter" into pixels when the wave hits it.
    
    // Base static noise (always faint)
    float staticNoise = step(0.9, random(floor(vPos.xz * 2.0) + floor(uTime * 5.0)));
    
    // Dynamic Reverb Noise (Triggers on impact)
    // The louder the wave (vImpactIntensity), the lower the threshold -> MORE PIXELS
    float reverbThreshold = 0.95 - (clamp(vImpactIntensity, 0.0, 1.0) * 0.6); 
    float reverbNoise = step(reverbThreshold, random(floor(vPos.xz * 3.0) + floor(uTime * 20.0)));
    
    // Combine noise
    float pixelGlitch = g * (staticNoise * 0.2 + reverbNoise * 1.5);

    // ─────────────────────────────────────────────────────────────────────────────

    // 3. COLOR MIXING
    vec3 color = mix(uColorDark, uColor, g * 0.6);
    
    // Highlight Wave Crests
    float waveHighlight = smoothstep(0.5, 3.0, abs(vWaveHeight));
    color += vec3(1.0) * waveHighlight * 0.8;
    
    // Apply Pixel Reverberation (Super Bright / Bloom Target)
    color += uColor * pixelGlitch * 4.0; 
    
    // Apply Rim Glow
    color += uColor * rim * 2.0;

    // 4. ALPHA & FADE
    float alpha = (g * 0.4 + waveHighlight * 0.5 + pixelGlitch * 0.8 + rim * 0.5) * poolMask;
    
    // Global Flash on first impact frame
    if (uImpactTime > 0.0) {
        float elapsed = uTime - uImpactTime;
        float flash = exp(-elapsed * 10.0) * 0.6;
        alpha += flash * poolMask;
        color += vec3(flash);
    }

    // Exit fade
    alpha *= (1.0 - uExitProgress);

    gl_FragColor = vec4(color, alpha);
}
`;
const DEFAULT_AUDIO = {
    // Keep the welcome impact on an authored file that exists in both Netlify
    // root deployments and GitHub Pages project-path deployments.
    impactSoundUrl: './system_sounds/helloandwelcomestartscreentone.mp3',
    impactSoundVolume: 1.0
};
export class DigitalRippleScene {
    domElement;
    scene;
    camera;
    renderer;
    composer;
    xrModeActive = isXRPresentationMode();
    unbindXRMode = null;
    sphere;
    gridMesh;
    particleSystem;
    // #region --- Scene presentation clock and authored entrance ---
    presentationTime = 0;
    lastFrameAt = null;
    entranceElapsed = 0;
    entranceTimeline = createWelcomeOrbEntrance(CONFIG.physics, CONFIG.grid.radius);
    spherePos = CONFIG.physics.startHeight;
    lastSize = "";
    // #endregion
    hasImpacted = false;
    isStarted = false;
    isExiting = false;
    exitStartTime = 0;
    particleVelocities = [];
    particlePositions = [];
    particleRotations = [];
    particleActive = false;
    dummy = new THREE.Object3D();
    // ─────────────────────────────────────────────────────────────────────────
    // Audio
    // ─────────────────────────────────────────────────────────────────────────
    audioConfig;
    impactAudio = null;
    hasPlayedImpactSound = false;
    impactAudioPlaybackState = "idle";
    options;
    raf = 0;
    entranceState = 'idle';
    entranceImpactTime = 0;
    onEntranceComplete = null;
    onEntranceError = null;
    constructor(audioConfig, options) {
        this.unbindXRMode = onXRPresentationModeChange((active) => this.handleXRModeChanged(active));
        this.audioConfig = { ...DEFAULT_AUDIO, ...(audioConfig ?? {}) };
        this.options = { autoStartLoop: options?.autoStartLoop ?? true, pixelRatioCap: Math.max(1, options?.pixelRatioCap ?? 2) };
        this.scene = new THREE.Scene();
        // Camera High Angle to see the round pool shape
        this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
        this.camera.position.set(0, 35, 45);
        this.camera.lookAt(0, 0, 0);
        this.renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: false,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.options.pixelRatioCap));
        // Default size (main.ts will overwrite this immediately with window size)
        this.renderer.setSize(400, 300);
        // ★ CRITICAL: Ensure fully transparent background for "void" effect
        this.renderer.setClearColor(0x000000, 0);
        this.domElement = this.renderer.domElement;
        this.domElement.style.opacity = '0';
        this.domElement.style.transition = 'opacity 0.6s ease';
        // POST-PROCESSING: Strong Bloom for that "Neon" look
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        // Bloom Settings (High strength for the pixels)
        const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 1.5, 0.5, 0.1);
        this.composer.addPass(bloom);
        this.setupScene();
        this.setupParticles();
        this.setupAudio();
        if (this.options.autoStartLoop)
            this.startLoop();
    }
    // #region --- GPU preparation (does not advance animation time) ---
    prewarm() {
        if (this.isStarted) return;
        // Compile all existing scene materials and bloom while hidden. No motion,
        // impact, audio or completion event is dispatched by resource preparation.
        this.sphere.visible = true;
        this.particleSystem.visible = true;
        try { this.renderOnce(); }
        finally {
            this.sphere.visible = false;
            this.particleSystem.visible = false;
        }
    }
    warmup() { this.prewarm(); }
    renderOnce() {
        this.gridMesh.material.uniforms.uTime.value = this.presentationTime;
        this.composer.render();
    }
    startLoop() {
        if (this.raf) return;
        this.lastFrameAt = null;
        this.raf = requestAnimationFrame(this.animate);
    }
    // #endregion
    handleXRModeChanged(active) {
        this.xrModeActive = active;
        applyXRDomVisibility(this.domElement, active, "block");
    }
    setupAudio() {
        // This scene owns one welcome-screen tone and never reuses folder interaction sounds.
        const impact = new Audio(this.audioConfig.impactSoundUrl);
        impact.preload = 'auto';
        impact.loop = false;
        impact.volume = Math.max(0, Math.min(1, this.audioConfig.impactSoundVolume));
        this.impactAudio = impact;
    }
    /**
     * Call this from a user gesture (startDrop) to reduce the chance of autoplay blocking
     * later playback when the orb lands.
     */
    primeAudioForLater(a = this.impactAudio) {
        if (!a)
            return;
        const originalVolume = a.volume;
        const originalMuted = a.muted;
        a.muted = true;
        a.volume = 0;
        try {
            const p = a.play();
            const restore = () => {
                a.pause();
                try {
                    a.currentTime = 0;
                }
                catch {
                    // ignore
                }
                a.muted = originalMuted;
                a.volume = originalVolume;
                this.impactAudioPlaybackState =
                    this.hasImpacted && !this.hasPlayedImpactSound ? "idle" : this.impactAudioPlaybackState;
                if (this.hasImpacted && !this.hasPlayedImpactSound)
                    this.playImpactSoundOnce();
            };
            if (p && typeof p.then === 'function') {
                void p.then(restore).catch(() => {
                    a.muted = originalMuted;
                    a.volume = originalVolume;
                    this.impactAudioPlaybackState = "blocked";
                });
                return;
            }
            restore();
        }
        catch {
            a.muted = originalMuted;
            a.volume = originalVolume;
            this.impactAudioPlaybackState = "blocked";
        }
    }
    playImpactSoundOnce() {
        if (this.hasPlayedImpactSound || this.impactAudioPlaybackState === "attempting")
            return;
        if (this.impactAudioPlaybackState === "blocked")
            return;
        const a = this.impactAudio;
        if (!a) {
            this.impactAudioPlaybackState = "blocked";
            return;
        }
        this.impactAudioPlaybackState = "attempting";
        try {
            a.currentTime = 0;
        }
        catch {
            // ignore
        }
        try {
            const p = a.play();
            const markStarted = () => {
                this.hasPlayedImpactSound = true;
                this.impactAudioPlaybackState = "played";
            };
            if (p && typeof p.then === 'function') {
                void p.then(markStarted).catch(() => {
                    this.impactAudioPlaybackState = "blocked";
                });
                return;
            }
            markStarted();
        }
        catch {
            this.impactAudioPlaybackState = "blocked";
        }
    }
    setupScene() {
        // 1. Grid Mesh (The Pool)
        // We use a large plane, but the Shader masks it into a circle.
        const geo = new THREE.PlaneGeometry(100, 100, 120, 120);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.ShaderMaterial({
            vertexShader: GridVertexShader,
            fragmentShader: GridFragmentShader,
            uniforms: {
                uTime: { value: 0 },
                uImpactTime: { value: -1.0 },
                uExitProgress: { value: 0.0 },
                uColor: { value: CONFIG.colors.grid },
                uColorDark: { value: CONFIG.colors.gridDark },
                uPoolRadius: { value: CONFIG.grid.radius }
            },
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending // Critical for the "Hologram" look
        });
        this.gridMesh = new THREE.Mesh(geo, mat);
        this.scene.add(this.gridMesh);
        // 2. The Sphere (Wireframe Ball)
        const sphereGeo = new THREE.IcosahedronGeometry(1.2, 2);
        const sphereMat = new THREE.MeshBasicMaterial({
            color: CONFIG.colors.sphere,
            wireframe: true,
            transparent: true,
            opacity: 0.9
        });
        this.sphere = new THREE.Mesh(sphereGeo, sphereMat);
        this.sphere.position.y = this.spherePos;
        this.sphere.visible = false;
        this.scene.add(this.sphere);
    }
    setupParticles() {
        // 3. Pixel Fragments (Exploding Cubes)
        const geometry = new THREE.BoxGeometry(0.35, 0.35, 0.35);
        const material = new THREE.MeshBasicMaterial({
            color: CONFIG.colors.particles
        });
        this.particleSystem = new THREE.InstancedMesh(geometry, material, CONFIG.particles.count);
        this.particleSystem.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.particleSystem.visible = false;
        this.scene.add(this.particleSystem);
        // Init Physics Data
        for (let i = 0; i < CONFIG.particles.count; i++) {
            this.particlePositions.push(new THREE.Vector3(0, -100, 0)); // Hidden
            // Random blast direction
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * CONFIG.particles.explosionForce;
            const lift = Math.random() * 5.0 + 5.0; // Ensure they go UP
            this.particleVelocities.push(new THREE.Vector3(Math.cos(angle) * speed, lift, Math.sin(angle) * speed));
            this.particleRotations.push(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5));
        }
    }
    // #region --- Responsive camera and presentation, independent of controls ---
    setSize(width, height, { fitEntrance = false, poolWidthPx = width * .43 } = {}) {
        const sizeKey = `${width}:${height}:${fitEntrance}:${poolWidthPx}`;
        if (sizeKey === this.lastSize) return false;
        this.lastSize = sizeKey;
        this.camera.aspect = width / height;
        this.camera.zoom = 1;
        this.camera.position.set(0, 35, 45);
        this.camera.lookAt(0, 0, 0);
        if (fitEntrance) {
            // A single camera fit against the actual independent rendering area:
            // keep the entire pool + spawn in frame, not just the tiny layout slot.
            this.camera.position.set(0, 40, 85);
            this.camera.lookAt(0, 4, 0);
            this.camera.updateMatrixWorld(true);
            this.camera.updateProjectionMatrix();
            const radius = CONFIG.grid.radius;
            const points = Array.from({ length: 64 }, (_, i) => {
                const angle = i * Math.PI / 32;
                return new THREE.Vector3(radius * Math.cos(angle), 0, radius * Math.sin(angle));
            });
            points.push(new THREE.Vector3(0, CONFIG.physics.startHeight + 3, 0), new THREE.Vector3(0, 1.2, 0));
            const projected = points.map(point => point.project(this.camera));
            const extent = projected.reduce((max, p) => Math.max(max, Math.abs(p.x), Math.abs(p.y)), 0.001);
            const xs = projected.map(point => point.x);
            const projectedPoolWidth = (Math.max(...xs) - Math.min(...xs)) * width / 2;
            this.camera.zoom = Math.min(1, .90 / extent, poolWidthPx / projectedPoolWidth);
        }
        this.camera.updateMatrixWorld(true);
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
        this.composer.setSize(width, height);
        return true;
    }
    startDrop() {
        if (this.isStarted) return;
        this.isStarted = true;
        this.entranceState = 'revealing';
        this.entranceElapsed = 0;
        this.lastFrameAt = null;
        this.sphere.position.y = CONFIG.physics.startHeight;
        this.sphere.visible = true;
        this.domElement.style.opacity = '1';
        // The first visible frame remains at the spawn point. The timeline
        // holds there throughout the authored canvas fade before gravity acts.
        this.renderOnce();
        this.startLoop();
        this.primeAudioForLater(this.impactAudio);
    }
    // #endregion
    triggerExit() {
        if (this.isExiting)
            return;
        this.isExiting = true;
        this.exitStartTime = this.presentationTime;
        // Visual flare-out
        this.domElement.style.filter = 'blur(20px) brightness(2.0)';
        setTimeout(() => (this.domElement.style.opacity = '0'), 400);
    }
    dispose() {
        this.unbindXRMode?.();
        this.unbindXRMode = null;
        // Stop & release audio
        if (this.impactAudio) {
            try {
                this.impactAudio.pause();
                // Clearing src helps GC in some browsers.
                this.impactAudio.src = '';
                this.impactAudio.load();
            }
            catch {
                // ignore
            }
            this.impactAudio = null;
        }
        if (this.raf) {
            cancelAnimationFrame(this.raf);
            this.raf = 0;
        }
        this.scene.traverse(object => {
            object.geometry?.dispose?.();
            object.material?.dispose?.();
        });
        this.composer.passes.forEach(pass => pass.dispose?.());
        this.composer.dispose?.();
        this.renderer.dispose();
        this.domElement.remove();
    }
    animate = (timestamp) => {
        this.raf = requestAnimationFrame(this.animate);
        if (this.xrModeActive || document.hidden) {
            this.lastFrameAt = null;
            return;
        }
        const delta = welcomePresentationDelta(this.lastFrameAt, timestamp);
        this.lastFrameAt = timestamp;
        this.presentationTime += delta;
        const elapsed = this.presentationTime;
        let entranceComplete = false;
        // #region --- Finite motion / one-shot impact ---
        if (this.isStarted && !this.isExiting && this.entranceState !== 'settled') {
            this.entranceElapsed += delta;
            const sample = sampleWelcomeOrbEntrance(this.entranceTimeline, this.entranceElapsed);
            const previousPhase = this.entranceState;
            this.entranceState = sample.phase;
            this.spherePos = sample.y;
            this.sphere.position.y = sample.y;
            this.sphere.rotation.x += delta * 4;
            if (!this.hasImpacted && (sample.phase === 'impact' || sample.phase === 'settled')) {
                this.hasImpacted = true;
                this.entranceImpactTime = elapsed - sample.impactAge;
                this.gridMesh.material.uniforms.uImpactTime.value = this.entranceImpactTime;
                this.particleActive = true;
                this.playImpactSoundOnce();
            }
            entranceComplete = previousPhase !== 'settled' && sample.phase === 'settled';
        } else if (this.isStarted && !this.isExiting) {
            this.sphere.rotation.x += delta * 4;
        }
        // #endregion
        // 2. FRAGMENT PARTICLES
        if (this.particleActive && !this.isExiting) {
            this.particleSystem.visible = true;
            for (let i = 0; i < CONFIG.particles.count; i++) {
                const vel = this.particleVelocities[i];
                const pos = this.particlePositions[i];
                // Physics Integration
                pos.addScaledVector(vel, delta);
                vel.y += CONFIG.physics.gravity * 0.5 * delta;
                vel.multiplyScalar(Math.pow(CONFIG.particles.decay, delta * 60));
                // Floor bounce
                if (pos.y < 0) {
                    pos.y = 0;
                    vel.y *= -0.6;
                }
                // Transform
                this.dummy.position.copy(pos);
                this.dummy.rotation.x += this.particleRotations[i].x * delta * 10.0;
                this.dummy.rotation.y += this.particleRotations[i].y * delta * 10.0;
                // Scale Down
                const impactTime = this.gridMesh.material.uniforms.uImpactTime.value;
                const age = elapsed - impactTime;
                const scale = Math.max(0, 1.0 - age * 0.4);
                this.dummy.scale.setScalar(scale);
                this.dummy.updateMatrix();
                this.particleSystem.setMatrixAt(i, this.dummy.matrix);
            }
            this.particleSystem.instanceMatrix.needsUpdate = true;
            if (elapsed - this.entranceImpactTime >= 2.5) {
                this.particleActive = false;
                this.particleSystem.visible = false;
            }
        }
        // 3. SHADER UNIFORMS
        const mat = this.gridMesh.material;
        mat.uniforms.uTime.value = elapsed;
        if (this.isExiting) {
            const exitP = (elapsed - this.exitStartTime) * 0.8;
            mat.uniforms.uExitProgress.value = Math.min(1.0, exitP);
        }
        try { this.composer.render(); }
        catch (error) {
            cancelAnimationFrame(this.raf);
            this.raf = 0;
            this.onEntranceError?.(error);
            return;
        }
        // Controls reveal only after the completed shockwave frame was submitted.
        if (entranceComplete) this.onEntranceComplete?.();
    };
}
