import * as THREE from 'three';
export const SKILLS_SYSTEM_VISUALS = [
    'field', 'swirl', 'helix', 'constellation', 'scanlines3d',
    'noiseCloud', 'orbitalRing', 'csharpStream', 'webOrbit',
    'matrixRain', 'cyberGrid', 'dataSphere', 'hexWave',
    'dnaStrand', 'warpStarfield', 'circuitNetwork',
    'voxelTerrain', 'dataBlocks', 'hyperCube',
    'equalizerColumns', 'cryptoChain', 'networkGrid',
    'voxelLava', 'cubeBlobs'
];
// =============================================================================
// 2. MAIN SYSTEM CLASS
// =============================================================================
export class SkillsBackdropSystem {
    root;
    xrOwned;
    // Resources
    glyphTexture = null;
    hexGeometry = null;
    boxGeometry = null;
    disposables = [];
    // Visual Registry
    visuals = new Map();
    visualWeights = new Map();
    // State
    isEnabled = false;
    mode = 'desktop';
    layerMode = 'world';
    zOffset = -12;
    // Visual State (Current)
    primaryColor = new THREE.Color(0x001133);
    secondaryColor = new THREE.Color(0x00ffff);
    distortion = 0.5;
    speed = 1.0;
    // Visual State (Target)
    targetPrimaryColor = new THREE.Color();
    targetSecondaryColor = new THREE.Color();
    targetDistortion = 0.5;
    targetSpeed = 1.0;
    targetVisualType = 'field';
    forcedVisualType = null;
    selectedSkillId = null;
    accessibility = {
        reducedMotion: false,
        intensity: 1.0,
    };
    xrStage = {
        depth: 4.4,
        height: 0.12,
        scale: 1.0,
        followStrength: 8.0,
    };
    xrAnchorInitialized = false;
    xrReadablePrimaryColor = new THREE.Color();
    xrReadableSecondaryColor = new THREE.Color();
    globalUniforms;
    constructor(options = {}) {
        this.xrOwned = options.xrOwned === true;
        this.root = new THREE.Group();
        this.root.name = "SkillsSystem_Root";
        this.root.position.z = this.zOffset;
        this.targetPrimaryColor.copy(this.primaryColor);
        this.targetSecondaryColor.copy(this.secondaryColor);
        this.globalUniforms = {
            uTime: { value: 0 },
            uResolution: { value: new THREE.Vector2(1, 1) },
            uColorA: { value: this.primaryColor },
            uColorB: { value: this.secondaryColor },
            uGlobalIntensity: { value: 1.0 },
            uDistortion: { value: 0.5 },
        };
        this.initSharedResources();
        this.initAllVisuals();
        this.applyLayerSettings();
    }
    // ===========================================================================
    // PUBLIC API
    // ===========================================================================
    // [ADDED] Required for AccessibilityManager to control visibility
    setVisible(visible) {
        this.setEnabled(visible);
    }
    setEnabled(enabled) {
        // 1. Optimization: Prevent redundant updates
        if (this.isEnabled === enabled)
            return;
        this.isEnabled = enabled;
        // 2. Strict Visibility Toggle
        this.root.visible = enabled;
    }
    update(dt) {
        // Pass 52 completion: pause active computation in xr-vr/xr-ar. The XR
        // skills visuals own the immersive Skills backdrop; this DOM/scene-direct
        // backdrop's animation loop must not compete. (Note: skill SELECTION
        // state still updates via setSkillSelected calls — those are pure
        // setters that don't run a tween, so they remain safe to fire.)
        if (!this.xrOwned) {
            try {
                const probe = window.__jamosPass51?.isDOMPresenterPaused;
                if (typeof probe === 'function' && probe('dom-skills-backdrop'))
                    return;
            }
            catch { }
        }
        // 1. Performance Guard: STRICTLY do nothing if disabled.
        // This saves CPU/GPU when the accessibility setting is active.
        if (!this.isEnabled)
            return;
        // 2. Accessibility: Reduced Motion handling
        // If reduced motion is ON, we pause time accumulation (0.0). If OFF, use 1.0.
        const motionScale = this.accessibility.reducedMotion ? 0.0 : 1.0;
        // Constant lerp factor for smooth transitions
        const lerpFactor = 4.0 * dt;
        // Determine target type
        const nextType = this.forcedVisualType || this.targetVisualType;
        // Smoothly interpolate parameters towards targets
        if (!this.forcedVisualType) {
            this.primaryColor.lerp(this.targetPrimaryColor, lerpFactor);
            this.secondaryColor.lerp(this.targetSecondaryColor, lerpFactor);
            this.distortion += (this.targetDistortion - this.distortion) * lerpFactor;
            this.speed += (this.targetSpeed - this.speed) * lerpFactor;
        }
        // Apply motionScale here to pause the shader time accumulation
        this.globalUniforms.uTime.value += dt * this.speed * motionScale;
        this.globalUniforms.uDistortion.value = this.distortion;
        this.globalUniforms.uColorA.value.copy(this.applyXRReadableColorFloor(this.primaryColor, this.xrReadablePrimaryColor));
        this.globalUniforms.uColorB.value.copy(this.applyXRReadableColorFloor(this.secondaryColor, this.xrReadableSecondaryColor));
        // Visual Weight Transitions
        const fadeSpeed = 3.0 * dt;
        this.visuals.forEach((object, type) => {
            let weight = this.visualWeights.get(type) || 0;
            const isTarget = (type === nextType);
            if (isTarget)
                weight = Math.min(weight + fadeSpeed, 1.0);
            else
                weight = Math.max(weight - fadeSpeed, 0.0);
            this.visualWeights.set(type, weight);
            // Optimization: Only set visible if weight is significant
            if (weight > 0.001) {
                object.visible = true;
                const mat = object.material;
                if (mat.uniforms.uOpacity) {
                    mat.uniforms.uOpacity.value = weight;
                }
            }
            else {
                object.visible = false;
            }
        });
    }
    resize(width, height) {
        this.globalUniforms.uResolution.value.set(width, height);
    }
    setMode(mode) {
        this.mode = mode;
        this.updateGlobalIntensity();
        this.applyLayerSettings();
    }
    setVisualParams(params) {
        if (params.primaryColor) {
            this.targetPrimaryColor.set(params.primaryColor);
            this.primaryColor.set(params.primaryColor);
        }
        if (params.secondaryColor) {
            this.targetSecondaryColor.set(params.secondaryColor);
            this.secondaryColor.set(params.secondaryColor);
        }
        if (params.distortion !== undefined) {
            this.targetDistortion = params.distortion;
            this.distortion = params.distortion;
        }
        if (params.speed !== undefined) {
            this.targetSpeed = params.speed;
            this.speed = params.speed;
        }
    }
    setSkillHover(skillId) {
        if (this.selectedSkillId)
            return;
        this.updateTargetState(skillId);
    }
    setSkillSelected(skillId) {
        this.selectedSkillId = skillId;
        if (skillId)
            this.updateTargetState(skillId, true);
        else
            this.setSkillHover(null);
    }
    setDebugVisual(type) {
        this.forcedVisualType = type;
        if (type === null)
            this.updateTargetState(this.selectedSkillId || null);
    }
    setLayerMode(mode) {
        this.layerMode = mode;
        this.applyLayerSettings();
    }
    setZOffset(z) {
        this.zOffset = z;
        this.root.position.z = z;
    }
    setXRStage(stage) {
        if (typeof stage.depth === 'number')
            this.xrStage.depth = Math.max(1.0, stage.depth);
        if (typeof stage.height === 'number')
            this.xrStage.height = THREE.MathUtils.clamp(stage.height, -1.5, 2.5);
        if (typeof stage.scale === 'number')
            this.xrStage.scale = THREE.MathUtils.clamp(stage.scale, 0.1, 8.0);
        if (typeof stage.followStrength === 'number')
            this.xrStage.followStrength = THREE.MathUtils.clamp(stage.followStrength, 1.0, 20.0);
    }
    updateXR(_camera, _dt) {
        if (this.mode === 'desktop')
            return;
        if (!this.xrAnchorInitialized && Math.abs(this.root.position.z) < 1e-4) {
            this.root.position.set(0, this.xrStage.height, -this.xrStage.depth);
            this.xrAnchorInitialized = true;
        }
        this.root.quaternion.identity();
        this.root.scale.setScalar(this.xrStage.scale);
        this.root.updateMatrix();
    }
    setAccessibility(options) {
        this.accessibility = options;
        this.updateGlobalIntensity();
    }
    dispose() {
        this.isEnabled = false;
        this.root.removeFromParent();
        if (this.glyphTexture)
            this.glyphTexture.dispose();
        if (this.hexGeometry)
            this.hexGeometry.dispose();
        if (this.boxGeometry)
            this.boxGeometry.dispose();
        this.disposables.forEach(d => d.dispose());
        this.visuals.clear();
    }
    // ===========================================================================
    // INTERNAL LOGIC
    // ===========================================================================
    applyLayerSettings() {
        let renderOrder = 0;
        let depthTest = true;
        let depthWrite = false;
        switch (this.layerMode) {
            case 'background':
                renderOrder = -999;
                depthTest = false;
                break;
            case 'overlay':
                renderOrder = 999;
                depthTest = false;
                break;
            case 'world':
            default:
                renderOrder = -46;
                depthTest = true;
                break;
        }
        this.visuals.forEach((obj) => {
            obj.renderOrder = renderOrder;
            obj.traverse((child) => {
                child.renderOrder = renderOrder;
                const anyChild = child;
                const mats = anyChild.material ? (Array.isArray(anyChild.material) ? anyChild.material : [anyChild.material]) : [];
                for (const mat of mats) {
                    if (!mat)
                        continue;
                    mat.depthTest = depthTest;
                    mat.depthWrite = depthWrite;
                    mat.transparent = true;
                    mat.toneMapped = false;
                    if (this.mode !== 'desktop')
                        mat.blending = THREE.AdditiveBlending;
                    mat.needsUpdate = true;
                }
            });
        });
    }
    updateGlobalIntensity() {
        let val = this.accessibility.intensity;
        // Pass 25: Skills visuals are real in-scene 3D visuals, not a background
        // billboard. Keep them luminous enough in AR/VR while still respecting user
        // intensity as an upper-level multiplier.
        if (this.mode === 'ar')
            val = Math.max(0.72, Math.min(1.05, val));
        else if (this.mode === 'vr')
            val = Math.max(1.18, val);
        this.globalUniforms.uGlobalIntensity.value = val;
    }
    applyXRReadableColorFloor(source, target) {
        target.copy(source);
        if (this.mode === 'desktop')
            return target;
        const hsl = { h: 0, s: 0, l: 0 };
        target.getHSL(hsl);
        const minLightness = this.mode === 'ar' ? 0.46 : 0.38;
        const minSaturation = 0.55;
        hsl.l = Math.max(hsl.l, minLightness);
        hsl.s = Math.max(hsl.s, minSaturation);
        target.setHSL(hsl.h, hsl.s, hsl.l);
        return target;
    }
    updateTargetState(skillId, isSelection = false) {
        if (this.forcedVisualType)
            return;
        // FIX: Do NOT set baseSpeed to 0 here based on reducedMotion.
        // Set the intended design speed. The update() loop handles the pause.
        if (!skillId) {
            this.targetPrimaryColor.setHex(0x001133);
            this.targetSecondaryColor.setHex(0x004455);
            this.targetDistortion = 0.5;
            this.targetSpeed = 0.2; // Idle speed
            this.targetVisualType = 'field';
            return;
        }
        const lowerId = skillId.toLowerCase();
        // Auto-selection logic
        if (lowerId.includes('c#') || lowerId.includes('dotnet') || lowerId.includes('unity') || lowerId.includes('backend')) {
            this.targetVisualType = 'matrixRain';
            this.targetPrimaryColor.setHex(0x00ff44);
            this.targetSecondaryColor.setHex(0x9b59b6);
        }
        else if (lowerId.includes('web') || lowerId.includes('react') || lowerId.includes('js')) {
            this.targetVisualType = 'webOrbit';
            this.targetPrimaryColor.setHex(0x222222);
            this.targetSecondaryColor.setHex(0x61dafb);
        }
        else if (lowerId.includes('shader') || lowerId.includes('glsl')) {
            this.targetVisualType = 'warpStarfield';
            this.targetPrimaryColor.setHex(0xff0055);
            this.targetSecondaryColor.setHex(0x00ffcc);
        }
        else if (lowerId.includes('data')) {
            this.targetVisualType = 'dataSphere';
            this.targetPrimaryColor.setHex(0x0088ff);
            this.targetSecondaryColor.setHex(0x00ffff);
        }
        else if (lowerId.includes('cyber')) {
            this.targetVisualType = 'cyberGrid';
            this.targetPrimaryColor.setHex(0xff00aa);
            this.targetSecondaryColor.setHex(0xaa00ff);
        }
        else if (lowerId.includes('hardware')) {
            this.targetVisualType = 'circuitNetwork';
            this.targetPrimaryColor.setHex(0xffaa00);
            this.targetSecondaryColor.setHex(0xffff00);
        }
        else {
            const hash = this.stringToHash(skillId);
            this.targetPrimaryColor.setHSL((hash % 360) / 360, 0.6, 0.2);
            this.targetSecondaryColor.setHSL(((hash + 180) % 360) / 360, 0.8, 0.6);
            const types = SKILLS_SYSTEM_VISUALS;
            this.targetVisualType = types[Math.abs(hash) % types.length];
        }
        if (isSelection) {
            this.targetDistortion = 2.0;
            this.targetSpeed = 0.05; // Slow down on select
        }
        else {
            this.targetDistortion = 1.0;
            this.targetSpeed = 1.5; // Fast on hover
        }
    }
    stringToHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = ((hash << 5) - hash) + str.charCodeAt(i);
            hash = hash & hash;
        }
        return hash;
    }
    // ===========================================================================
    // 4. RESOURCE GENERATION
    // ===========================================================================
    initSharedResources() {
        const size = 512;
        const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(size, size) : document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (ctx) {
            ctx.clearRect(0, 0, size, size);
            const rows = 8, cols = 8;
            const cellW = size / cols, cellH = size / rows;
            const chars = ['{', '}', '<', '>', '(', ')', '[', ']', ';', ':', '/', '*', '+', '=', '-', '!', '#', '.', '?', '&', '|', '%', '$', '@', '0', '1', 'v', 'o', 'i', 'd', 'f', 'x', 'c', 'l', 'a', 's', 's', 'p', 'u', 'b', 'l', 'i', 'c', 'r', 'e', 't', 'u', 'r'];
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 36px "Courier New", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let i = 0; i < rows * cols; i++) {
                const char = chars[i % chars.length];
                const col = i % cols, row = Math.floor(i / cols);
                ctx.fillText(char, col * cellW + cellW / 2, row * cellH + cellH / 2);
            }
            this.glyphTexture = new THREE.CanvasTexture(canvas);
            this.glyphTexture.magFilter = THREE.LinearFilter;
            this.disposables.push(this.glyphTexture);
        }
        const cyl = new THREE.CylinderGeometry(1, 1, 0.2, 6);
        cyl.rotateX(Math.PI / 2);
        this.hexGeometry = cyl;
        this.disposables.push(this.hexGeometry);
        this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
        this.disposables.push(this.boxGeometry);
    }
    initAllVisuals() {
        this.createPointVisual('field');
        this.createPointVisual('swirl');
        this.createPointVisual('helix');
        this.createPointVisual('noiseCloud');
        this.createPointVisual('orbitalRing');
        this.createLineVisual('constellation');
        this.createInstancedVisual('scanlines3d');
        this.createCsharpStreamVisual();
        this.createWebOrbitVisual();
        this.createMatrixRainVisual();
        this.createCyberGridVisual();
        this.createDataSphereVisual();
        this.createHexWaveVisual();
        this.createDnaVisual();
        this.createWarpVisual();
        this.createCircuitVisual();
        this.createVoxelTerrainVisual();
        this.createDataBlocksVisual();
        this.createHyperCubeVisual();
        this.createEqualizerVisual();
        this.createCryptoChainVisual();
        this.createNetworkGridVisual();
        this.createVoxelLavaVisual();
        this.createCubeBlobsVisual();
        SKILLS_SYSTEM_VISUALS.forEach(t => this.visualWeights.set(t, 0));
    }
    // ===========================================================================
    // 5. VISUAL GENERATORS (Updated)
    // ===========================================================================
    createVoxelTerrainVisual() {
        if (!this.boxGeometry)
            return;
        const size = 30;
        const count = size * size;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.boxGeometry.getAttribute('position'));
        geometry.setAttribute('normal', this.boxGeometry.getAttribute('normal'));
        geometry.setIndex(this.boxGeometry.getIndex());
        const offsets = new Float32Array(count * 3);
        for (let x = 0; x < size; x++) {
            for (let z = 0; z < size; z++) {
                const i = x * size + z;
                offsets[i * 3] = (x - size / 2) * 1.2;
                offsets[i * 3 + 1] = -5;
                offsets[i * 3 + 2] = (z - size / 2) * 1.2;
            }
        }
        geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; uniform float uDistortion; attribute vec3 aOffset; varying float vH; void main() { vec3 pos = aOffset; float h = sin(pos.x * 0.3 + uTime) * cos(pos.z * 0.3 + uTime) * 3.0 * uDistortion; pos.y += h; vec4 mv = modelViewMatrix * vec4(pos + position, 1.0); gl_Position = projectionMatrix * mv; vH = h; }`,
            fragmentShader: `uniform vec3 uColorA; uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying float vH; void main() { if(uOpacity<0.01) discard; vec3 c = mix(uColorB, uColorA, (vH + 3.0) / 6.0); gl_FragColor = vec4(c, uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('voxelTerrain', mesh);
    }
    createDataBlocksVisual() {
        if (!this.boxGeometry)
            return;
        const count = 500;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.boxGeometry.getAttribute('position'));
        geometry.setAttribute('normal', this.boxGeometry.getAttribute('normal'));
        geometry.setIndex(this.boxGeometry.getIndex());
        const randoms = new Float32Array(count * 3); // x, z, speed
        for (let i = 0; i < count; i++) {
            randoms[i * 3] = (Math.random() - 0.5) * 40;
            randoms[i * 3 + 1] = (Math.random() - 0.5) * 10 - 5;
            randoms[i * 3 + 2] = 2.0 + Math.random() * 3.0;
        }
        geometry.setAttribute('aData', new THREE.InstancedBufferAttribute(randoms, 3));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute vec3 aData; varying float vAlpha; void main() { float x = aData.x; float z = aData.y; float speed = aData.z; float y = mod(10.0 - uTime * speed, 20.0) - 10.0; vec3 pos = vec3(x, y, z) + position * 0.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0); vAlpha = 1.0 - smoothstep(5.0, 10.0, abs(y)); }`,
            fragmentShader: `uniform vec3 uColorA; uniform float uGlobalIntensity; uniform float uOpacity; varying float vAlpha; void main() { if(uOpacity<0.01) discard; gl_FragColor = vec4(uColorA, vAlpha * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('dataBlocks', mesh);
    }
    createHyperCubeVisual() {
        if (!this.boxGeometry)
            return;
        const count = 20;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.boxGeometry.getAttribute('position'));
        geometry.setIndex(this.boxGeometry.getIndex());
        const ids = new Float32Array(count);
        for (let i = 0; i < count; i++)
            ids[i] = i;
        geometry.setAttribute('aId', new THREE.InstancedBufferAttribute(ids, 1));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute float aId; varying float vId; void main() { vId = aId; float s = 1.0 + aId * 0.5; float angle = uTime * (0.2 + aId * 0.1); float c = cos(angle); float si = sin(angle); mat3 rot = mat3(c, 0, si, 0, 1, 0, -si, 0, c); vec3 pos = rot * (position * s); gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0); }`,
            fragmentShader: `uniform vec3 uColorA; uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying float vId; void main() { if(uOpacity<0.01) discard; vec3 col = mix(uColorA, uColorB, vId / 20.0); gl_FragColor = vec4(col, 0.3 * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, wireframe: true
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('hyperCube', mesh);
    }
    createEqualizerVisual() {
        if (!this.boxGeometry)
            return;
        const count = 30;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.boxGeometry.getAttribute('position'));
        geometry.setIndex(this.boxGeometry.getIndex());
        const offsets = new Float32Array(count);
        for (let i = 0; i < count; i++)
            offsets[i] = (i - count / 2) * 1.5;
        geometry.setAttribute('aX', new THREE.InstancedBufferAttribute(offsets, 1));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute float aX; void main() { float h = 1.0 + abs(sin(uTime * 5.0 + aX * 0.5)) * 8.0; vec3 pos = position; pos.y *= h; pos.x += aX; gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0); }`,
            fragmentShader: `uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; void main() { if(uOpacity<0.01) discard; gl_FragColor = vec4(uColorB, 0.8 * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('equalizerColumns', mesh);
    }
    createCryptoChainVisual() {
        if (!this.boxGeometry)
            return;
        const count = 50;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.boxGeometry.getAttribute('position'));
        geometry.setIndex(this.boxGeometry.getIndex());
        const progress = new Float32Array(count);
        for (let i = 0; i < count; i++)
            progress[i] = i / count;
        geometry.setAttribute('aProg', new THREE.InstancedBufferAttribute(progress, 1));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute float aProg; void main() { float t = uTime * 0.5 + aProg * 6.28; vec3 pos = position * 0.8; pos.x += cos(t) * 10.0; pos.y += sin(t * 2.0) * 4.0; pos.z += sin(t) * 5.0 - 10.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0); }`,
            fragmentShader: `uniform vec3 uColorA; uniform float uGlobalIntensity; uniform float uOpacity; void main() { if(uOpacity<0.01) discard; gl_FragColor = vec4(uColorA, uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, wireframe: true
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('cryptoChain', mesh);
    }
    createNetworkGridVisual() {
        if (!this.boxGeometry)
            return;
        const count = 200;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.boxGeometry.getAttribute('position'));
        geometry.setIndex(this.boxGeometry.getIndex());
        const posData = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            posData[i * 3] = Math.floor((Math.random() - 0.5) * 20) * 2;
            posData[i * 3 + 1] = Math.floor((Math.random() - 0.5) * 10) * 2;
            posData[i * 3 + 2] = Math.floor((Math.random() - 0.5) * 10) * 2;
        }
        geometry.setAttribute('aPos', new THREE.InstancedBufferAttribute(posData, 3));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute vec3 aPos; varying float vAlpha; void main() { vec3 pos = position * 0.8 + aPos; gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0); float blink = sin(uTime * 3.0 + aPos.x + aPos.y); vAlpha = smoothstep(0.8, 1.0, blink); }`,
            fragmentShader: `uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying float vAlpha; void main() { if(uOpacity<0.01) discard; gl_FragColor = vec4(uColorB, vAlpha * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('networkGrid', mesh);
    }
    // 7. VOXEL LAVA LAMP
    createVoxelLavaVisual() {
        if (!this.boxGeometry)
            return;
        const count = 300;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.boxGeometry.getAttribute('position'));
        geometry.setIndex(this.boxGeometry.getIndex());
        const offsets = new Float32Array(count * 3);
        const params = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
            offsets[i * 3] = (Math.random() - 0.5) * 20; // X
            offsets[i * 3 + 1] = 0; // Y dynamic
            offsets[i * 3 + 2] = (Math.random() - 0.5) * 10; // Z
            params[i * 2] = 0.5 + Math.random() * 1.5; // Speed
            params[i * 2 + 1] = Math.random() * 20.0; // Phase
        }
        geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
        geometry.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 2));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute vec3 aOffset; attribute vec2 aParams; varying float vH; void main() { float speed = aParams.x; float phase = aParams.y; float y = mod(uTime * speed + phase, 20.0) - 10.0; vec3 pos = aOffset; pos.y = y; vec3 vPos = position * (1.0 + sin(uTime + phase)*0.2) + pos; gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0); vH = y; }`,
            fragmentShader: `uniform vec3 uColorA; uniform float uGlobalIntensity; uniform float uOpacity; varying float vH; void main() { if(uOpacity<0.01) discard; float alpha = 1.0 - smoothstep(8.0, 10.0, abs(vH)); gl_FragColor = vec4(uColorA, alpha * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('voxelLava', mesh);
    }
    // 8. CUBE BLOBS
    createCubeBlobsVisual() {
        if (!this.boxGeometry)
            return;
        const grid = 12;
        const count = grid * grid * grid;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.boxGeometry.getAttribute('position'));
        geometry.setIndex(this.boxGeometry.getIndex());
        const coords = new Float32Array(count * 3);
        let i = 0;
        for (let x = 0; x < grid; x++) {
            for (let y = 0; y < grid; y++) {
                for (let z = 0; z < grid; z++) {
                    coords[i * 3] = (x - grid / 2) * 1.5;
                    coords[i * 3 + 1] = (y - grid / 2) * 1.5;
                    coords[i * 3 + 2] = (z - grid / 2) * 1.5;
                    i++;
                }
            }
        }
        geometry.setAttribute('aPos', new THREE.InstancedBufferAttribute(coords, 3));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute vec3 aPos; varying float vScale; void main() { vec3 pos = aPos; float n = sin(pos.x * 0.2 + uTime) + sin(pos.y * 0.3 + uTime * 0.8) + sin(pos.z * 0.2 + uTime * 0.5); float scale = smoothstep(1.5, 2.0, n); vec3 vPos = position * scale + pos; gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0); vScale = scale; }`,
            fragmentShader: `uniform vec3 uColorA; uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying float vScale; void main() { if(uOpacity<0.01 || vScale < 0.01) discard; vec3 c = mix(uColorB, uColorA, vScale); gl_FragColor = vec4(c, uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('cubeBlobs', mesh);
    }
    createMatrixRainVisual() {
        if (!this.glyphTexture)
            return;
        const count = 3000;
        const geometry = new THREE.InstancedBufferGeometry();
        const baseGeo = new THREE.PlaneGeometry(0.5, 0.5);
        geometry.setAttribute('position', baseGeo.getAttribute('position'));
        geometry.setAttribute('uv', baseGeo.getAttribute('uv'));
        geometry.setIndex(baseGeo.getIndex());
        const offsets = new Float32Array(count * 3);
        const speedPhase = new Float32Array(count * 2);
        const charIndex = new Float32Array(count);
        const cols = 40;
        for (let i = 0; i < count; i++) {
            const col = i % cols;
            offsets[i * 3] = (col / cols) * 50 - 25;
            offsets[i * 3 + 1] = Math.random() * 40 - 20;
            offsets[i * 3 + 2] = (Math.floor(i / cols) / (count / cols)) * -10;
            speedPhase[i * 2] = 2.0 + Math.random() * 4.0;
            speedPhase[i * 2 + 1] = Math.random() * 100.0;
            charIndex[i] = Math.floor(Math.random() * 64);
        }
        geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
        geometry.setAttribute('aSpeedPhase', new THREE.InstancedBufferAttribute(speedPhase, 2));
        geometry.setAttribute('aCharIndex', new THREE.InstancedBufferAttribute(charIndex, 1));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute vec3 aOffset; attribute vec2 aSpeedPhase; attribute float aCharIndex; varying vec2 vUv; varying float vOpacity; varying float vCharIndex; varying float vIsHead; void main() { vUv = uv; vCharIndex = aCharIndex; float speed = aSpeedPhase.x; float phase = aSpeedPhase.y; vec3 pos = aOffset; float yFall = mod(pos.y - uTime * speed + phase, 40.0) - 20.0; pos.y = yFall; vec4 mvPosition = modelViewMatrix * vec4(pos + position, 1.0); gl_Position = projectionMatrix * mvPosition; float cycle = mod(uTime * 10.0 + phase, 1.0); vIsHead = step(0.9, cycle); vOpacity = smoothstep(-20.0, -10.0, pos.y) * (1.0 - smoothstep(10.0, 20.0, pos.y)); }`,
            fragmentShader: `uniform sampler2D uAtlas; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying vec2 vUv; varying float vOpacity; varying float vCharIndex; varying float vIsHead; void main() { if (uOpacity < 0.01) discard; float idx = floor(vCharIndex); float col = mod(idx, 8.0); float row = floor(idx / 8.0); vec2 atlasUV = (vUv + vec2(col, row)) / 8.0; vec4 tex = texture2D(uAtlas, atlasUV); if (tex.a < 0.1) discard; vec3 finalColor = mix(uColorB, uColorA, step(32.0, idx)); if (vIsHead > 0.5) finalColor = vec3(1.0); gl_FragColor = vec4(finalColor, tex.a * vOpacity * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uAtlas: { value: this.glyphTexture }, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('matrixRain', mesh);
        this.disposables.push(geometry, material);
    }
    createCyberGridVisual() {
        const geometry = new THREE.PlaneGeometry(60, 60, 60, 60);
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; uniform float uDistortion; varying vec2 vUv; varying float vHeight; void main() { vUv = uv; vec3 pos = position; float wave = sin(pos.x * 0.2 + uTime) * cos(pos.y * 0.2 + uTime) * 2.0 * uDistortion; pos.z += wave; vHeight = wave; gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0); }`,
            fragmentShader: `uniform vec3 uColorA; uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying vec2 vUv; varying float vHeight; void main() { if (uOpacity < 0.01) discard; float gridX = step(0.97, fract(vUv.x * 60.0)); float gridY = step(0.97, fract(vUv.y * 60.0 + vHeight * 0.1)); float grid = max(gridX, gridY); vec3 col = mix(uColorA, uColorB, vHeight * 0.5 + 0.5); float alpha = grid * uGlobalIntensity * uOpacity * (1.0 - distance(vUv, vec2(0.5)) * 2.0); gl_FragColor = vec4(col, alpha); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, wireframe: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.rotation.x = -Math.PI / 2.5;
        mesh.position.y = -5;
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('cyberGrid', mesh);
        this.disposables.push(geometry, material);
    }
    createDataSphereVisual() {
        const count = 1000;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos((Math.random() * 2) - 1);
            const r = 8.0;
            positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            positions[i * 3 + 2] = r * Math.cos(phi);
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; void main() { vec3 pos = position; float t = uTime * 0.2; float x = pos.x * cos(t) - pos.z * sin(t); float z = pos.x * sin(t) + pos.z * cos(t); pos.x = x; pos.z = z; vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mvPosition; gl_PointSize = (40.0 / -mvPosition.z); }`,
            fragmentShader: `uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; void main() { if (uOpacity < 0.01) discard; float r = length(gl_PointCoord - vec2(0.5)); if (r > 0.5) discard; float c = smoothstep(0.2, 0.3, r) - smoothstep(0.4, 0.5, r); gl_FragColor = vec4(uColorB, c * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const points = new THREE.Points(geometry, material);
        points.visible = false;
        this.root.add(points);
        this.visuals.set('dataSphere', points);
        this.disposables.push(geometry, material);
    }
    createHexWaveVisual() {
        if (!this.hexGeometry)
            return;
        const count = 400;
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', this.hexGeometry.getAttribute('position'));
        if (this.hexGeometry.getAttribute('normal'))
            geometry.setAttribute('normal', this.hexGeometry.getAttribute('normal'));
        if (this.hexGeometry.getAttribute('uv'))
            geometry.setAttribute('uv', this.hexGeometry.getAttribute('uv'));
        if (this.hexGeometry.index)
            geometry.setIndex(this.hexGeometry.index);
        const offsets = new Float32Array(count * 3);
        let i = 0;
        const width = 20;
        for (let x = 0; x < width; x++) {
            for (let z = 0; z < width; z++) {
                if (i >= count)
                    break;
                const xPos = (x - 10) * 1.8 + (z % 2) * 0.9;
                const zPos = (z - 10) * 1.6;
                offsets[i * 3] = xPos;
                offsets[i * 3 + 1] = -5;
                offsets[i * 3 + 2] = zPos;
                i++;
            }
        }
        geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute vec3 aOffset; varying float vHeight; void main() { vec3 pos = aOffset; float wave = sin(pos.x * 0.5 + uTime) * sin(pos.z * 0.5 + uTime); float h = 1.0 + wave * 2.0; vec3 vPos = position; vPos.y *= h; vPos += pos; vHeight = h; gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0); }`,
            fragmentShader: `uniform vec3 uColorA; uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying float vHeight; void main() { if (uOpacity < 0.01) discard; vec3 col = mix(uColorA, uColorB, (vHeight - 0.5) / 2.0); gl_FragColor = vec4(col, 0.6 * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('hexWave', mesh);
        this.disposables.push(geometry, material);
    }
    createDnaVisual() {
        const pointsCount = 600;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(pointsCount * 3);
        const strandIndex = new Float32Array(pointsCount);
        const offsetInStrand = new Float32Array(pointsCount);
        for (let i = 0; i < pointsCount; i++) {
            const strand = i % 2;
            const progress = Math.floor(i / 2) / (pointsCount / 2);
            positions[i * 3] = 0;
            positions[i * 3 + 1] = (progress * 40.0) - 20.0;
            positions[i * 3 + 2] = 0;
            strandIndex[i] = strand;
            offsetInStrand[i] = progress;
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('aStrand', new THREE.BufferAttribute(strandIndex, 1));
        geometry.setAttribute('aProgress', new THREE.BufferAttribute(offsetInStrand, 1));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute float aStrand; attribute float aProgress; varying float vStrand; void main() { vStrand = aStrand; vec3 pos = position; float angle = aProgress * 20.0 + uTime; float radius = 5.0; float offset = (aStrand > 0.5) ? 3.14159 : 0.0; pos.x = cos(angle + offset) * radius; pos.z = sin(angle + offset) * radius; float tilt = 0.5; float y = pos.y * cos(tilt) - pos.z * sin(tilt); float z = pos.y * sin(tilt) + pos.z * cos(tilt); pos.y = y; pos.z = z; vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mvPosition; gl_PointSize = (60.0 / -mvPosition.z); }`,
            fragmentShader: `uniform vec3 uColorA; uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying float vStrand; void main() { if (uOpacity < 0.01) discard; if (length(gl_PointCoord - 0.5) > 0.5) discard; vec3 col = (vStrand > 0.5) ? uColorA : uColorB; gl_FragColor = vec4(col, uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const points = new THREE.Points(geometry, material);
        points.visible = false;
        this.root.add(points);
        this.visuals.set('dnaStrand', points);
        this.disposables.push(geometry, material);
    }
    createWarpVisual() {
        const count = 2000;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const randoms = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const r = 2.0 + Math.random() * 20.0;
            positions[i * 3] = r * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.sin(theta);
            positions[i * 3 + 2] = Math.random() * 100.0 - 50.0;
            randoms[i] = Math.random();
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; uniform float uSpeed; attribute float aRandom; void main() { vec3 pos = position; float speed = 20.0 * (1.0 + aRandom); pos.z = mod(pos.z + uTime * speed, 100.0) - 50.0; vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mvPosition; gl_PointSize = (100.0 * aRandom / -mvPosition.z); }`,
            fragmentShader: `uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; void main() { if (uOpacity < 0.01) discard; float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uColorB, (1.0 - d*2.0) * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const points = new THREE.Points(geometry, material);
        points.visible = false;
        this.root.add(points);
        this.visuals.set('warpStarfield', points);
        this.disposables.push(geometry, material);
    }
    createCircuitVisual() {
        const count = 200;
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        for (let i = 0; i < count; i++) {
            let x = (Math.random() - 0.5) * 40;
            let y = (Math.random() - 0.5) * 20;
            let z = (Math.random() - 0.5) * 5;
            positions.push(x, y, z);
            x += (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 5);
            positions.push(x, y, z);
            positions.push(x, y, z);
            y += (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 5);
            positions.push(x, y, z);
        }
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; varying float vAlpha; void main() { vec3 pos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0); float blink = sin(pos.x * 0.5 + uTime * 5.0) * sin(pos.y * 0.5 + uTime * 3.0); vAlpha = smoothstep(0.0, 0.1, blink); }`,
            fragmentShader: `uniform vec3 uColorA; uniform float uGlobalIntensity; uniform float uOpacity; varying float vAlpha; void main() { if (uOpacity < 0.01) discard; gl_FragColor = vec4(uColorA, vAlpha * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const lines = new THREE.LineSegments(geometry, material);
        lines.visible = false;
        this.root.add(lines);
        this.visuals.set('circuitNetwork', lines);
        this.disposables.push(geometry, material);
    }
    // --- EXISTING ---
    createCsharpStreamVisual() { this.createMatrixRainVisual(); }
    createWebOrbitVisual() {
        if (!this.glyphTexture)
            return;
        const count = 500;
        const geometry = new THREE.InstancedBufferGeometry();
        const baseGeo = new THREE.PlaneGeometry(0.8, 0.8);
        geometry.setAttribute('position', baseGeo.getAttribute('position'));
        geometry.setAttribute('uv', baseGeo.getAttribute('uv'));
        geometry.setIndex(baseGeo.getIndex());
        const orbitParams = new Float32Array(count * 4);
        const typeParams = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            orbitParams[i * 4 + 0] = 3.0 + Math.random() * 10.0;
            orbitParams[i * 4 + 1] = (0.2 + Math.random() * 0.5) * (Math.random() > 0.5 ? 1 : -1);
            orbitParams[i * 4 + 2] = Math.random() * Math.PI * 2;
            orbitParams[i * 4 + 3] = (Math.random() - 0.5) * 6.0;
            typeParams[i] = Math.random() > 0.7 ? 1.0 : 0.0;
        }
        geometry.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitParams, 4));
        geometry.setAttribute('aType', new THREE.InstancedBufferAttribute(typeParams, 1));
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; attribute vec4 aOrbit; attribute float aType; varying vec2 vUv; varying float vAlpha; void main() { vUv = uv; float t = uTime * aOrbit.y * (aType > 0.5 ? 3.0 : 1.0); float angle = t + aOrbit.z; vec3 pos = vec3(cos(angle)*aOrbit.x, aOrbit.w + sin(t*0.5)*2.0, sin(angle)*aOrbit.x); float tilt = 0.3; float yT = pos.y * cos(tilt) - pos.z * sin(tilt); float zT = pos.y * sin(tilt) + pos.z * cos(tilt); pos.y = yT; pos.z = zT; gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + position, 1.0); vAlpha = 1.0 - smoothstep(15.0, 20.0, -gl_Position.z); }`,
            fragmentShader: `uniform sampler2D uAtlas; uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying vec2 vUv; varying float vAlpha; void main() { if (uOpacity < 0.01) discard; vec4 tex = texture2D(uAtlas, vUv); if (tex.a < 0.1) discard; gl_FragColor = vec4(uColorB, tex.a * vAlpha * uGlobalIntensity * uOpacity); }`,
            uniforms: { ...this.globalUniforms, uAtlas: { value: this.glyphTexture }, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.InstancedMesh(geometry, material, count);
        mesh.visible = false;
        this.root.add(mesh);
        this.visuals.set('webOrbit', mesh);
        this.disposables.push(geometry, material);
    }
    createPointVisual(type) {
        const count = 1500;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const randoms = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 30;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
            randoms[i] = Math.random();
        }
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));
        let posLogic = '';
        switch (type) {
            case 'field':
                posLogic = `float t=uTime*(0.2+aRandom*0.2); pos.y=mod(pos.y+10.0+t,20.0)-10.0; pos.x+=sin(pos.y*0.5+uTime*0.5)*0.5*uDistortion;`;
                break;
            case 'swirl':
                posLogic = `float r=length(pos.xy); float a=atan(pos.y,pos.x)+ (5.0/(r+0.1))*uTime*0.2; pos.x=cos(a)*r; pos.y=sin(a)*r; pos.z+=sin(r*2.0-uTime)*uDistortion;`;
                break;
            case 'helix':
                posLogic = `float t=uTime*0.5; pos.y=mod(pos.y+t*5.0,20.0)-10.0; float a=pos.y*0.5+t; float r=5.0+sin(uTime+pos.y)*uDistortion; float s=(aRandom>0.5)?0.0:3.14; pos.x=cos(a+s)*r; pos.z=sin(a+s)*r;`;
                break;
            case 'noiseCloud':
                posLogic = `pos.x+=sin(uTime*0.5+aRandom*10.0)*uDistortion; pos.y+=cos(uTime*0.3+aRandom*10.0)*uDistortion; pos.z+=sin(uTime*0.7+aRandom*10.0)*uDistortion;`;
                break;
            case 'orbitalRing':
                posLogic = `float a=aRandom*6.28; float r=8.0+(pos.x/30.0)*2.0; float t=sin(uTime*0.2)*0.5; vec3 rp=vec3(cos(a+uTime*0.1)*r, sin(a*3.0)*0.5*uDistortion, sin(a+uTime*0.1)*r); float yt=rp.y; rp.y=yt*cos(t)-rp.z*sin(t); rp.z=yt*sin(t)+rp.z*cos(t); pos=rp;`;
                break;
        }
        const material = new THREE.ShaderMaterial({
            vertexShader: `uniform float uTime; uniform float uDistortion; attribute float aRandom; varying float vAlpha; void main() { vec3 pos = position; ${posLogic} vec4 mv=modelViewMatrix*vec4(pos,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(4.0*aRandom+2.0)*(10.0/-mv.z); vAlpha=(length(pos.xy)>12.)?0.:1.; }`,
            fragmentShader: `uniform vec3 uColorB; uniform float uGlobalIntensity; uniform float uOpacity; varying float vAlpha; void main() { if(uOpacity<0.01) discard; float r=distance(gl_PointCoord,vec2(0.5)); if(r>0.5)discard; gl_FragColor=vec4(uColorB, vAlpha*pow(1.0-r*2.0,2.0)*uGlobalIntensity*uOpacity); }`,
            uniforms: { ...this.globalUniforms, uOpacity: { value: 0 } },
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
        });
        const points = new THREE.Points(geometry, material);
        points.visible = false;
        this.root.add(points);
        this.visuals.set(type, points);
        this.disposables.push(geometry, material);
    }
    // FIX 2: Rename argument to _type to suppress "unused variable" warning
    createLineVisual(_type) {
        this.createPointVisual('constellation');
    }
    // FIX 2: Rename argument to _type to suppress "unused variable" warning
    createInstancedVisual(_type) {
        this.createMatrixRainVisual();
    }
}
