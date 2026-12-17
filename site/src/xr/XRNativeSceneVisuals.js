import * as THREE from "three";
export class XRNativeSceneVisuals {
    root = new THREE.Group();
    driftGeo;
    baseGeo;
    driftMat;
    drift;
    backdropGeo;
    backdropMat;
    backdrop;
    uTime = { value: 0 };
    uOpacity = { value: 0 };
    uColorA = { value: new THREE.Color(0x4fd6ff) };
    uColorB = { value: new THREE.Color(0x9b6bff) };
    mode = "vr";
    enabled = false;
    targetOpacity = 0;
    stageDepth = 3.0;
    stageHeight = 1.4;
    currentRoute = 'home';
    // Mode-dependent visibility floor so AR (passthrough) stays subtle and VR can be
    // a touch richer; tuned to be conservative. Adjust on-device.
    static AR_OPACITY = 0.62;
    static VR_OPACITY = 0.92;
    constructor(options = {}) {
        const count = Math.max(16, Math.min(512, Math.floor(options.instanceCount ?? 240)));
        const depthSpan = Math.max(4, options.depthSpan ?? 18);
        this.root.name = "xr-native-scene-visuals";
        this.root.visible = false;
        this.root.renderOrder = -47;
        // ── Drifting shard field ────────────────────────────────────────────────
        this.baseGeo = new THREE.TetrahedronGeometry(0.16, 0);
        this.driftGeo = new THREE.InstancedBufferGeometry();
        this.driftGeo.index = this.baseGeo.index;
        this.driftGeo.attributes.position = this.baseGeo.attributes.position;
        const seeds = new Float32Array(count * 3); // x, y, base-z phase
        const params = new Float32Array(count * 3); // drift speed, tumble speed, scale
        for (let i = 0; i < count; i++) {
            seeds[i * 3 + 0] = (Math.random() * 2 - 1) * 6.5; // x spread (m)
            seeds[i * 3 + 1] = (Math.random() * 2 - 1) * 2.8; // y spread (m)
            seeds[i * 3 + 2] = Math.random() * depthSpan; // z phase (m)
            params[i * 3 + 0] = 0.5 + Math.random() * 1.4; // drift speed
            params[i * 3 + 1] = (Math.random() * 2 - 1) * 1.3; // tumble speed
            params[i * 3 + 2] = 0.55 + Math.random() * 1.1; // per-shard scale
        }
        this.driftGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 3));
        this.driftGeo.setAttribute("aParam", new THREE.InstancedBufferAttribute(params, 3));
        this.driftGeo.instanceCount = count;
        this.driftMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: this.uTime,
                uOpacity: this.uOpacity,
                uColorA: this.uColorA,
                uColorB: this.uColorB,
                uDepthSpan: { value: depthSpan },
            },
            vertexShader: /* glsl */ `
        precision mediump float;
        uniform float uTime;
        uniform float uDepthSpan;
        attribute vec3 aSeed;   // x, y, z-phase
        attribute vec3 aParam;  // driftSpeed, tumbleSpeed, scale
        varying float vFade;
        varying float vDepthT;
        void main() {
          float driftSpeed = aParam.x;
          float tumbleSpeed = aParam.y;
          float scale = aParam.z;

          // recycle depth toward the viewer (negative Z is in front in view space)
          float z = -mod(aSeed.z + uTime * driftSpeed, uDepthSpan);

          // cheap Y-axis tumble (ambient, no full rotation matrix needed)
          float a = uTime * tumbleSpeed + aSeed.x;
          float s = sin(a);
          float c = cos(a);
          vec3 p = position * scale;
          vec3 spun = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);

          vec3 localPos = vec3(aSeed.x, aSeed.y, z) + spun;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(localPos, 1.0);

          // fade in from the far plane, fade out as it passes the viewer
          float depthT = clamp(-z / uDepthSpan, 0.0, 1.0);
          vDepthT = depthT;
          vFade = (1.0 - smoothstep(0.78, 1.0, depthT)) * smoothstep(0.0, 0.12, depthT);
        }
      `,
            fragmentShader: /* glsl */ `
        precision mediump float;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying float vFade;
        varying float vDepthT;
        void main() {
          vec3 col = mix(uColorA, uColorB, vDepthT);
          gl_FragColor = vec4(col, vFade * uOpacity * 0.85);
        }
      `,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
        });
        this.drift = new THREE.Mesh(this.driftGeo, this.driftMat);
        this.drift.frustumCulled = false; // instanced field spans the stage; skip per-mesh cull
        this.drift.renderOrder = -47;
        this.root.add(this.drift);
        // ── Soft gradient backdrop ──────────────────────────────────────────────
        this.backdropGeo = new THREE.PlaneGeometry(34, 18);
        this.backdropMat = new THREE.ShaderMaterial({
            uniforms: {
                uOpacity: this.uOpacity,
                uColorA: this.uColorA,
                uColorB: this.uColorB,
            },
            vertexShader: /* glsl */ `
        precision mediump float;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: /* glsl */ `
        precision mediump float;
        uniform float uOpacity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        void main() {
          float g = smoothstep(0.0, 1.0, vUv.y);
          vec3 col = mix(uColorB * 0.42, uColorA * 0.68, g);
          // radial vignette keeps the edges from hard-cutting in the headset FOV
          float r = distance(vUv, vec2(0.5));
          float vig = 1.0 - smoothstep(0.32, 0.72, r);
          gl_FragColor = vec4(col, vig * uOpacity * 0.48);
        }
      `,
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
        });
        this.backdropMat.forceSinglePass = true;
        this.backdropMat.userData.jamosXRTransparentSinglePassCertification = 'PASS69.509-XRNativeSceneVisuals-backdrop-explicit-PlaneGeometry';
        this.backdrop = new THREE.Mesh(this.backdropGeo, this.backdropMat);
        this.backdrop.frustumCulled = false;
        this.backdrop.renderOrder = -48;
        this.root.add(this.backdrop);
        this.applyStageTransform();
    }
    setMode(mode) {
        this.mode = mode === "ar" ? "ar" : "vr";
    }
    setRoute(route) {
        const normalized = String(route || 'home').toLowerCase().split(':')[0];
        if (normalized === this.currentRoute)
            return;
        this.currentRoute = normalized;
        switch (normalized) {
            case 'about':
                this.setColors(0x2f9dff, 0x625cff);
                break;
            case 'projects':
                this.setColors(0x00eaff, 0x1f55ff);
                break;
            case 'skills':
                this.setColors(0x35ff8a, 0x00cfff);
                break;
            case 'contact':
                this.setColors(0xff4fd8, 0x35dfff);
                break;
            default:
                this.setColors(0x4fd6ff, 0x9b6bff);
                break;
        }
    }
    /** Enabled = the field eases in; disabled = it eases out (and hides at ~0). */
    setEnabled(enabled, immediate = false) {
        this.enabled = !!enabled;
        if (!immediate)
            return;
        this.targetOpacity = this.enabled ? this.getModeOpacity() : 0;
        this.uOpacity.value = this.targetOpacity;
        this.root.visible = this.uOpacity.value > 0.004;
    }
    /** depth = metres in front of the anchor; height = vertical offset (metres). */
    setStage(depth, height) {
        if (Number.isFinite(depth))
            this.stageDepth = Math.max(1.0, depth);
        if (Number.isFinite(height))
            this.stageHeight = THREE.MathUtils.clamp(height, -1.5, 3.0);
        this.applyStageTransform();
    }
    applyStageTransform() {
        // Local space: the field sits in front of (and slightly below) the anchor; the
        // backdrop sits a little further out. root is parented to the front-stage group.
        this.drift.position.set(0, this.stageHeight - 0.2, -this.stageDepth);
        this.backdrop.position.set(0, this.stageHeight, -(this.stageDepth + 4.5));
    }
    update(dt) {
        const t = Math.max(0, Math.min(0.05, dt)); // clamp to avoid jumps after a stall
        this.uTime.value += t;
        const floor = this.getModeOpacity();
        this.targetOpacity = this.enabled ? floor : 0;
        // ease opacity (frame-rate independent)
        const k = 1 - Math.exp(-6.0 * t);
        this.uOpacity.value += (this.targetOpacity - this.uOpacity.value) * k;
        const visible = this.uOpacity.value > 0.004;
        if (this.root.visible !== visible)
            this.root.visible = visible;
    }
    getModeOpacity() {
        return this.mode === "ar" ? XRNativeSceneVisuals.AR_OPACITY : XRNativeSceneVisuals.VR_OPACITY;
    }
    getDiagnostics() {
        return {
            enabled: this.enabled,
            mode: this.mode,
            route: this.currentRoute,
            opacity: this.uOpacity.value,
            targetOpacity: this.targetOpacity,
            rootVisible: this.root.visible,
            parentName: this.root.parent?.name ?? null,
            stageDepth: this.stageDepth,
            stageHeight: this.stageHeight,
            shardInstances: this.driftGeo.instanceCount,
            driftVisible: this.drift.visible,
            backdropVisible: this.backdrop.visible,
        };
    }
    setColors(a, b) {
        this.uColorA.value.set(a);
        this.uColorB.value.set(b);
    }
    dispose() {
        try {
            this.root.parent?.remove(this.root);
        }
        catch { /* noop */ }
        this.driftGeo.dispose();
        this.baseGeo.dispose();
        this.driftMat.dispose();
        this.backdropGeo.dispose();
        this.backdropMat.dispose();
    }
}
