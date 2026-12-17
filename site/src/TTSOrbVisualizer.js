import * as THREE from "three";
function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function mix(a, b, t) { return a + (b - a) * t; }
export class TTSOrbVisualizer {
    object3d;
    _root;
    _pivot;
    _haloGroup;
    _fxGroup;
    _shellPts;
    _innerPts;
    _lines;
    _haloY2K;
    _haloRetro;
    _shellMat;
    _innerMat;
    _haloMatY2K;
    _haloMatRetro;
    _lineMat;
    _bandTex;
    _bandCount;
    _bandPixels;
    _uniformMats = [];
    _target = new THREE.Vector3();
    _pos = new THREE.Vector3();
    _tmpView = new THREE.Vector3();
    _tmpCamPos = new THREE.Vector3();
    _time = 0;
    _activeTarget = false;
    _fade = 0;
    _sharp = 0;
    _aestheticMode = 0.0;
    _haloScale = 1.0;
    _radius = 0.08;
    _baseRadius = 0.08;
    _scaleMultiplier = 1.0;
    _targetScaleMultiplier = 1.0;
    _presetMultiplier = 1.0;
    _overlayPush = 0.026;
    _targetOverlayPush = 0.026;
    _fadeInSpeed = 7.25;
    _fadeOutSpeed = 8.5;
    _sharpenSpeed = 5.5;
    _haloScaleSpeed = 8.0;
    constructor(scene, opts) {
        this._bandCount = Math.max(8, Math.min(128, (opts?.bandCount ?? 48) | 0));
        if (Number.isFinite(opts?.radius)) {
            this._radius = clamp(Number(opts.radius), 0.02, 0.6);
        }
        this._baseRadius = this._radius;
        this._root = new THREE.Group();
        this._root.visible = false;
        this._root.matrixAutoUpdate = true;
        this._root.frustumCulled = false;
        this._pivot = new THREE.Group();
        this._pivot.matrixAutoUpdate = true;
        this._pivot.frustumCulled = false;
        this._haloGroup = new THREE.Group();
        this._haloGroup.matrixAutoUpdate = true;
        this._haloGroup.frustumCulled = false;
        this._fxGroup = new THREE.Group();
        this._fxGroup.matrixAutoUpdate = true;
        this._fxGroup.frustumCulled = false;
        this._pivot.add(this._haloGroup);
        this._pivot.add(this._fxGroup);
        this._root.add(this._pivot);
        this.object3d = this._root;
        this._bandPixels = new Uint8Array(this._bandCount);
        this._bandTex = new THREE.DataTexture(this._bandPixels, this._bandCount, 1, THREE.RedFormat, THREE.UnsignedByteType);
        this._bandTex.needsUpdate = true;
        this._bandTex.minFilter = THREE.NearestFilter;
        this._bandTex.magFilter = THREE.NearestFilter;
        this._bandTex.wrapS = THREE.ClampToEdgeWrapping;
        this._bandTex.wrapT = THREE.ClampToEdgeWrapping;
        this._bandTex.generateMipmaps = false;
        this._buildLayers();
        this.setVisualPreset("default");
        this.setAestheticMode("cleanY2K");
        scene.add(this._root);
    }
    dispose() {
        try {
            this._root.parent?.remove(this._root);
        }
        catch { }
        try {
            this._shellPts.geometry.dispose();
        }
        catch { }
        try {
            this._innerPts.geometry.dispose();
        }
        catch { }
        try {
            this._lines.geometry.dispose();
        }
        catch { }
        try {
            this._haloY2K.geometry.dispose();
        }
        catch { }
        try {
            this._haloRetro.geometry.dispose();
        }
        catch { }
        try {
            this._shellMat.dispose();
        }
        catch { }
        try {
            this._innerMat.dispose();
        }
        catch { }
        try {
            this._lineMat.dispose();
        }
        catch { }
        try {
            this._haloMatY2K.dispose();
        }
        catch { }
        try {
            this._haloMatRetro.dispose();
        }
        catch { }
        try {
            this._bandTex.dispose();
        }
        catch { }
        this._uniformMats.length = 0;
    }
    getRoot() { return this._root; }
    getPivot() { return this._pivot; }
    setAestheticMode(mode) {
        const k = String(mode ?? "").toLowerCase();
        this._aestheticMode = k.includes("retro") ? 1.0 : 0.0;
        if (this._haloY2K)
            this._haloY2K.visible = this._aestheticMode < 0.5;
        if (this._haloRetro)
            this._haloRetro.visible = this._aestheticMode >= 0.5;
        for (let i = 0; i < this._uniformMats.length; i++) {
            const u = this._uniformMats[i].uniforms;
            if (u.uAestheticMode)
                u.uAestheticMode.value = this._aestheticMode;
        }
    }
    setActive(on) { this._activeTarget = !!on; }
    start() { this.setActive(true); }
    stop() { this.setActive(false); }
    pause() { this.setActive(false); }
    resume() { this.setActive(true); }
    setTargetWorldPosition(pos) {
        if (pos && pos.isVector3)
            this._target.copy(pos);
    }
    setTarget(targetOrPos, _quatIgnored, radiusMaybe) {
        if (!targetOrPos)
            return;
        if (targetOrPos.isVector3) {
            this.setTargetWorldPosition(targetOrPos);
            if (Number.isFinite(radiusMaybe))
                this.setRadius(Number(radiusMaybe));
            return;
        }
        const target = targetOrPos;
        if (target.pos && target.pos.isVector3)
            this.setTargetWorldPosition(target.pos);
        if (Number.isFinite(target.radius))
            this.setRadius(Number(target.radius));
    }
    setRadius(r) {
        if (!Number.isFinite(r))
            return;
        this._radius = clamp(Number(r), 0.02, 0.6);
        this._baseRadius = this._radius;
    }
    getBaseRadius() { return this._baseRadius; }
    setScaleMultiplier(v) {
        if (!Number.isFinite(v))
            return;
        this._targetScaleMultiplier = clamp(Number(v), 0.25, 3.0);
    }
    setOverlayPush(v) {
        if (!Number.isFinite(v))
            return;
        this._targetOverlayPush = clamp(Number(v), 0.0, 0.12);
    }
    setVisualPreset(name) {
        const k = String(name ?? "default").toLowerCase();
        if (k === "timeline-year") {
            this._presetMultiplier = 0.72;
            return;
        }
        if (k === "timeline-entry") {
            this._presetMultiplier = 0.90;
            return;
        }
        if (k === "grid") {
            this._presetMultiplier = 0.95;
            return;
        }
        if (k === "rail") {
            this._presetMultiplier = 1.00;
            return;
        }
        if (k === "zenith-card" || k === "zenith" || k === "spotlight-card") {
            this._presetMultiplier = 0.62;
            return;
        }
        if (k === "operating-instructions" || k === "ops-panel" || k === "panel-header") {
            this._presetMultiplier = 0.66;
            return;
        }
        this._presetMultiplier = 1.00;
    }
    update(dt, camera, bands) {
        const d = clamp(dt || 0, 0, 0.05);
        this._time += d;
        const targetFade = this._activeTarget ? 1.0 : 0.0;
        const fadeSpeed = targetFade > this._fade ? this._fadeInSpeed : this._fadeOutSpeed;
        this._fade += (targetFade - this._fade) * (1 - Math.exp(-fadeSpeed * d));
        this._fade = clamp01(this._fade);
        const targetSharp = this._activeTarget ? 1.0 : 0.0;
        this._sharp += (targetSharp - this._sharp) * (1 - Math.exp(-this._sharpenSpeed * d));
        this._sharp = clamp01(this._sharp);
        this._scaleMultiplier += (this._targetScaleMultiplier - this._scaleMultiplier) * (1 - Math.exp(-8.5 * d));
        this._overlayPush += (this._targetOverlayPush - this._overlayPush) * (1 - Math.exp(-9.0 * d));
        const visible = this._fade > 0.01;
        this._root.visible = visible;
        if (!visible)
            return;
        this._resolveCameraWorldPosition(camera, this._tmpCamPos);
        this._tmpView.copy(this._tmpCamPos).sub(this._target);
        const viewLenSq = this._tmpView.lengthSq();
        if (viewLenSq > 1e-10)
            this._tmpView.multiplyScalar(1 / Math.sqrt(viewLenSq));
        else
            this._tmpView.set(0, 0, 1);
        this._pos.copy(this._target).addScaledVector(this._tmpView, this._overlayPush);
        this._root.position.copy(this._pos);
        const effectiveScale = this._computeEffectiveScale();
        this._root.scale.setScalar(effectiveScale);
        const bootSoft = (1.0 - this._fade) * 0.85;
        const sharpVal = clamp01(this._sharp * (1.0 - bootSoft));
        const stats = this._updateBandTexture(bands);
        this._applyUniforms(sharpVal, stats, this._tmpCamPos);
        this._animateRig(d, stats.avg, stats.lowAvg, sharpVal);
    }
    _computeEffectiveScale() {
        const presetGuard = this._presetMultiplier < 1.0 ? this._presetMultiplier : 1.0;
        return this._radius * this._scaleMultiplier * presetGuard * 3.5;
    }
    _resolveCameraWorldPosition(camera, out) {
        if (camera.isCamera)
            camera.getWorldPosition(out);
        else
            out.set(0, 0, 2.35);
    }
    _updateBandTexture(bands) {
        const data = this._bandPixels;
        const src = bands;
        const n = Math.min(data.length, src?.length ?? 0);
        let sum = 0;
        let low = 0;
        let mid = 0;
        let high = 0;
        const lowCut = Math.floor(data.length * 0.25);
        const highCut = Math.floor(data.length * 0.7);
        for (let i = 0; i < data.length; i++) {
            const v = i < n ? clamp01(Number(src[i]) || 0) : 0;
            data[i] = (v * 255) | 0;
            sum += v;
            if (i < lowCut)
                low += v;
            else if (i < highCut)
                mid += v;
            else
                high += v;
        }
        this._bandTex.needsUpdate = true;
        const avg = data.length > 0 ? sum / data.length : 0;
        const lowAvg = low / Math.max(1, lowCut);
        const midAvg = mid / Math.max(1, highCut - lowCut);
        const highAvg = high / Math.max(1, data.length - highCut);
        return { avg, lowAvg, midAvg, highAvg };
    }
    _applyUniforms(sharpVal, stats, camPos) {
        const pulse = clamp01(0.28 + stats.lowAvg * 0.9 + stats.midAvg * 0.4);
        const spark = clamp01(stats.highAvg * 1.2);
        for (let i = 0; i < this._uniformMats.length; i++) {
            const u = this._uniformMats[i].uniforms;
            if (u.uTime)
                u.uTime.value = this._time;
            if (u.uAlpha)
                u.uAlpha.value = this._fade;
            if (u.uSharp)
                u.uSharp.value = sharpVal;
            if (u.uCamPos)
                u.uCamPos.value.copy(camPos);
            if (u.uBandTex)
                u.uBandTex.value = this._bandTex;
            if (u.uPulse)
                u.uPulse.value = pulse;
            if (u.uSpark)
                u.uSpark.value = spark;
        }
        this._lineMat.opacity = clamp01(this._fade * (0.18 + stats.midAvg * 0.45 + stats.highAvg * 0.12));
    }
    _animateRig(d, avg, lowAvg, sharpVal) {
        this._pivot.rotation.y = Math.sin(this._time * 0.27) * 0.035;
        this._pivot.rotation.x = Math.cos(this._time * 0.23) * 0.022;
        const haloTarget = 1.0 + avg * 0.08 + lowAvg * 0.05 + (1.0 - sharpVal) * 0.02;
        this._haloScale += (haloTarget - this._haloScale) * (1 - Math.exp(-this._haloScaleSpeed * d));
        this._haloGroup.scale.setScalar(this._haloScale);
    }
    _buildLayers() {
        this._haloMatY2K = this._makeHaloY2KMaterial();
        this._haloY2K = new THREE.Mesh(new THREE.TorusGeometry(0.80, 0.12, 64, 128), this._haloMatY2K);
        this._haloY2K.renderOrder = 10;
        this._haloY2K.frustumCulled = false;
        this._haloY2K.rotation.x = Math.PI * 0.15;
        this._haloY2K.rotation.z = Math.PI * 0.05;
        this._haloGroup.add(this._haloY2K);
        this._haloMatRetro = this._makeHaloRetroMaterial();
        this._haloRetro = new THREE.Mesh(new THREE.SphereGeometry(1.0, 64, 64), this._haloMatRetro);
        this._haloRetro.renderOrder = 10;
        this._haloRetro.frustumCulled = false;
        this._haloGroup.add(this._haloRetro);
        this._shellMat = this._makePointsMaterial({ inner: false });
        this._shellPts = new THREE.Points(this._buildSpherePoints(16000, 1.0, true), this._shellMat);
        this._shellPts.renderOrder = 20;
        this._shellPts.frustumCulled = false;
        this._fxGroup.add(this._shellPts);
        this._innerMat = this._makePointsMaterial({ inner: true });
        this._innerPts = new THREE.Points(this._buildSpherePoints(4500, 0.45, false), this._innerMat);
        this._innerPts.renderOrder = 15;
        this._innerPts.frustumCulled = false;
        this._fxGroup.add(this._innerPts);
        this._lineMat = new THREE.LineBasicMaterial({
            color: new THREE.Color(0.45, 0.78, 1.0),
            transparent: true,
            opacity: 0.18,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        this._lines = new THREE.LineSegments(this._buildNetworkLines(250, 500, 0.40), this._lineMat);
        this._lines.renderOrder = 18;
        this._lines.frustumCulled = false;
        this._fxGroup.add(this._lines);
        this._uniformMats.push(this._shellMat, this._innerMat, this._haloMatY2K, this._haloMatRetro);
    }
    _makeHaloY2KMaterial() {
        return new THREE.ShaderMaterial({
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            uniforms: {
                uTime: { value: 0 },
                uAlpha: { value: 0 },
                uSharp: { value: 0 },
                uPulse: { value: 0.2 },
                uSpark: { value: 0.0 },
                uCamPos: { value: new THREE.Vector3() }
            },
            vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        varying float vWave;
        varying float vOuter;
        uniform float uTime;
        uniform float uPulse;

        void main() {
          vNormalW = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
          vec2 r = normalize(vec2(position.x, position.z));
          vec2 n2 = normalize(vec2(normal.x, normal.z));
          vOuter = dot(n2, r);

          float t = uTime * 1.5;
          float angle = atan(position.z, position.x);
          float w1 = sin(angle * 4.0 + t * 1.2);
          float w2 = cos(angle * 3.0 - t);
          float w3 = sin(position.y * 10.0 + t * 0.8);
          vWave = (w1 * 0.5 + w2 * 0.3 + w3 * 0.2);

          vec3 newPos = position + normal * (vWave * 0.01 * uPulse);
          vWorldPos = (modelMatrix * vec4(newPos, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
        }
      `,
            fragmentShader: /* glsl */ `
        uniform float uAlpha; uniform float uSharp; uniform float uPulse;
        uniform float uSpark; uniform float uTime; uniform vec3 uCamPos;
        varying vec3 vWorldPos; varying vec3 vNormalW; varying float vWave;
        varying float vOuter;

        void main() {
          if (vOuter < 0.0) discard;

          vec3 vdir = normalize(uCamPos - vWorldPos);
          vec3 liquidN = normalize(vNormalW + vec3(vWave, -vWave, vWave) * 0.25);
          float ndv = dot(liquidN, vdir);
          if (ndv <= 0.0) discard;

          float fresnel = pow(1.0 - ndv, mix(2.0, 4.0, uSharp));
          float ribbon = pow(abs(vWave), 3.0);

          vec3 coreColor = vec3(0.0, 0.15, 0.5);
          vec3 rimColor = vec3(0.3, 0.85, 1.0);
          vec3 col = mix(coreColor, rimColor, fresnel + ribbon * 0.5);
          col += vec3(1.0) * ribbon * uPulse * 1.2;

          float baseAlpha = (0.1 + fresnel * 0.6 + ribbon * 0.4) * (0.3 + uPulse * 0.7);
          float outerKeep = smoothstep(0.05, 0.25, vOuter);
          baseAlpha *= outerKeep;

          gl_FragColor = vec4(col, clamp(baseAlpha * uAlpha, 0.0, 0.85));
        }
      `,
        });
    }
    _makeHaloRetroMaterial() {
        return new THREE.ShaderMaterial({
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 },
                uAlpha: { value: 0 },
                uSharp: { value: 0 },
                uPulse: { value: 0.2 },
                uSpark: { value: 0.0 },
                uCamPos: { value: new THREE.Vector3() }
            },
            vertexShader: /* glsl */ `
        varying vec3 vWorldPos; varying vec3 vNormalW;
        void main() {
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          vNormalW = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
        }
      `,
            fragmentShader: /* glsl */ `
        uniform float uAlpha; uniform float uPulse; uniform float uSpark; uniform vec3 uCamPos;
        varying vec3 vWorldPos; varying vec3 vNormalW;

        float dither(vec2 pos) {
          int x = int(mod(pos.x, 4.0)); int y = int(mod(pos.y, 4.0)); int i = x + y * 4;
          if(i==0)return 0.0625; if(i==1)return 0.5625; if(i==2)return 0.1875; if(i==3)return 0.6875;
          if(i==4)return 0.8125; if(i==5)return 0.3125; if(i==6)return 0.9375; if(i==7)return 0.4375;
          if(i==8)return 0.25;   if(i==9)return 0.75;   if(i==10)return 0.125; if(i==11)return 0.625;
          if(i==12)return 1.0;   if(i==13)return 0.5;   if(i==14)return 0.875; if(i==15)return 0.375;
          return 0.0;
        }

        void main() {
          vec3 vdir = normalize(uCamPos - vWorldPos);
          float ndv = max(dot(vNormalW, vdir), 0.0);
          float fresnel = clamp(1.0 - ndv, 0.0, 1.0);
          float dThresh = dither(gl_FragCoord.xy * 0.5);
          float retroEnergy = fresnel + (uPulse * 0.8) + (uSpark * 0.5);
          if (retroEnergy < dThresh * 1.5) discard;
          vec3 col = mix(vec3(0.1, 0.5, 0.9), vec3(0.8, 0.95, 1.0), step(0.8, retroEnergy));
          gl_FragColor = vec4(col, 0.85 * uAlpha);
        }
      `,
        });
    }
    _makePointsMaterial(opts) {
        return new THREE.ShaderMaterial({
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 },
                uAlpha: { value: 0 },
                uSharp: { value: 0 },
                uCamPos: { value: new THREE.Vector3() },
                uBandTex: { value: this._bandTex },
                uBandCount: { value: this._bandCount },
                uInner: { value: opts.inner ? 1.0 : 0.0 },
                uAestheticMode: { value: this._aestheticMode }
            },
            vertexShader: /* glsl */ `
        precision highp float;
        uniform float uTime; uniform float uAlpha; uniform float uSharp;
        uniform float uBandCount; uniform sampler2D uBandTex;
        uniform vec3 uCamPos; uniform float uInner; uniform float uAestheticMode;
        attribute vec3 aNormal; attribute float aSeed; attribute float aBand; attribute float aRadJitter;
        varying float vAlpha; varying float vRim; varying float vGlow;
        varying vec2 vGridCoord; varying float vStream;

        void main() {
          float b = texture2D(uBandTex, vec2((aBand + 0.5) / uBandCount, 0.5)).r;
          float phi = acos(aNormal.y);
          float theta = atan(aNormal.z, aNormal.x);
          vGridCoord = vec2(theta / (2.0 * 3.14159), phi / 3.14159);
          vStream = mod(aSeed + uTime * (0.2 + b * 0.5), 1.0);

          vec3 nW = normalize((modelMatrix * vec4(aNormal, 0.0)).xyz);
          vec3 vdir = normalize(uCamPos - (modelMatrix * vec4(position, 1.0)).xyz);
          float ndv = max(dot(nW, vdir), 0.0);
          float rim = clamp(1.0 - ndv, 0.0, 1.0);

          vRim = rim;
          vGlow = (uInner > 0.5) ? (0.25 + 0.75 * b) : (0.45 + 0.55 * max(b, rim));

          float inoutPulse = sin(uTime * 5.5 + aSeed * 7.0) * 0.5 + 0.5;
          float shellBlend = mix(inoutPulse, 1.0, smoothstep(0.35, 0.95, rim));
          float liquidBob = sin(uTime * 2.0 + aSeed * 10.0) * 0.02;
          float disp = (uInner > 0.5) ? (0.01 * b + liquidBob) : (b * rim * 0.06 * shellBlend);

          vec4 mv = modelViewMatrix * vec4(position * (1.0 + aRadJitter) + aNormal * disp, 1.0);
          gl_Position = projectionMatrix * mv;

          float sizeBase = (uInner > 0.5) ? 1.5 : mix(2.5, 1.5, uSharp);
          float rawSize = (sizeBase + b * 2.0) * (300.0 / max(0.001, -mv.z));
          float maxSize = (uInner > 0.5) ? 8.0 : 12.0;
          if (uAestheticMode > 0.5) maxSize = 3.0;
          gl_PointSize = clamp(rawSize, 1.0, maxSize);

          float alphaBase = (uInner > 0.5) ? 0.35 : 0.30;
          vAlpha = uAlpha * alphaBase * mix(0.5, 1.0, rim) * (0.4 + 0.6 * b);
        }
      `,
            fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uInner; uniform float uAestheticMode; uniform float uTime;
        varying float vAlpha; varying float vRim; varying float vGlow;
        varying vec2 vGridCoord; varying float vStream;

        float dither(vec2 pos) {
          int x = int(mod(pos.x, 4.0)); int y = int(mod(pos.y, 4.0)); int i = x + y * 4;
          if(i==0)return 0.0625; if(i==1)return 0.5625; if(i==2)return 0.1875; if(i==3)return 0.6875;
          if(i==4)return 0.8125; if(i==5)return 0.3125; if(i==6)return 0.9375; if(i==7)return 0.4375;
          if(i==8)return 0.25;   if(i==9)return 0.75;   if(i==10)return 0.125; if(i==11)return 0.625;
          if(i==12)return 1.0;   if(i==13)return 0.5;   if(i==14)return 0.875; if(i==15)return 0.375;
          return 0.0;
        }

        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(p, p);
          if (r2 > 1.35) discard;
          float mask = smoothstep(1.0, 0.0, r2) * vAlpha;

          if (uAestheticMode < 0.5) {
            float droplet = smoothstep(1.0, 0.3, r2);
            float highlight = smoothstep(0.6, 0.0, length(p - vec2(-0.2, 0.2))) * 0.6;
            mask *= (droplet + highlight);
          } else {
            float dThresh = dither(gl_FragCoord.xy);
            if (mask < dThresh * 0.5) discard;
            mask = 0.15;
          }

          vec3 col = (uInner > 0.5)
            ? mix(vec3(0.2, 0.6, 0.9), vec3(1.0), 0.5)
            : mix(vec3(0.5, 0.8, 1.0), vec3(1.0), vRim);
          gl_FragColor = vec4(col, mask);
        }
      `,
        });
    }
    _buildSpherePoints(count, radius, shellBias) {
        const n = Math.max(1000, Math.min(80000, count | 0));
        const positions = new Float32Array(n * 3);
        const normals = new Float32Array(n * 3);
        const seeds = new Float32Array(n);
        const bands = new Float32Array(n);
        const jitter = new Float32Array(n);
        const phi = (1 + Math.sqrt(5)) * 0.5;
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n;
            const y = 1 - 2 * t;
            const rr = Math.sqrt(Math.max(0, 1 - y * y));
            const theta = 2 * Math.PI * (i / phi);
            const x = Math.cos(theta) * rr;
            const z = Math.sin(theta) * rr;
            const o = i * 3;
            positions[o + 0] = x * radius;
            positions[o + 1] = y * radius;
            positions[o + 2] = z * radius;
            normals[o + 0] = x;
            normals[o + 1] = y;
            normals[o + 2] = z;
            seeds[i] = Math.random();
            const u = Math.random();
            bands[i] = shellBias
                ? Math.floor(Math.pow(u, 0.58) * (this._bandCount - 1))
                : Math.floor(Math.pow(u, 1.25) * (this._bandCount - 1));
            jitter[i] = shellBias ? (Math.random() * 0.012 - 0.006) : (Math.random() * 0.045 - 0.022);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geo.setAttribute("aNormal", new THREE.BufferAttribute(normals, 3));
        geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
        geo.setAttribute("aBand", new THREE.BufferAttribute(bands, 1));
        geo.setAttribute("aRadJitter", new THREE.BufferAttribute(jitter, 1));
        geo.computeBoundingSphere();
        return geo;
    }
    _buildNetworkLines(pointCount, segmentCount, radius) {
        const pts = [];
        const phi = (1 + Math.sqrt(5)) * 0.5;
        for (let i = 0; i < pointCount; i++) {
            const t = (i + 0.5) / pointCount;
            const y = 1 - 2 * t;
            const rr = Math.sqrt(Math.max(0, 1 - y * y));
            const theta = 2 * Math.PI * (i / phi);
            const x = Math.cos(theta) * rr;
            const z = Math.sin(theta) * rr;
            const inward = radius * mix(0.78, 1.0, Math.random());
            pts.push(new THREE.Vector3(x * inward, y * inward, z * inward));
        }
        const pos = new Float32Array(segmentCount * 2 * 3);
        for (let e = 0; e < segmentCount; e++) {
            const i = (Math.random() * pointCount) | 0;
            const step = 1 + ((Math.random() * 11) | 0);
            const dir = Math.random() < 0.5 ? -1 : 1;
            const j = (i + dir * step + pointCount) % pointCount;
            const a = pts[i];
            const b = pts[j];
            const o = e * 6;
            pos[o + 0] = a.x;
            pos[o + 1] = a.y;
            pos[o + 2] = a.z;
            pos[o + 3] = b.x;
            pos[o + 4] = b.y;
            pos[o + 5] = b.z;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        geo.computeBoundingSphere();
        return geo;
    }
}
