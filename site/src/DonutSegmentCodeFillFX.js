import * as THREE from "three";
function smoothDamp(current, target, lambda, dt) {
    // Exponential smoothing (stable, no overshoot)
    const t = 1 - Math.exp(-lambda * dt);
    return current + (target - current) * t;
}
function wrapAngle0To2PI(a) {
    const two = Math.PI * 2;
    a = a % two;
    return a < 0 ? a + two : a;
}
function angleInRange(a, start, end) {
    // all in [0,2pi)
    if (start <= end)
        return a >= start && a <= end;
    // wrapped
    return a >= start || a <= end;
}
export class DonutSegmentCodeFillFX {
    cfg;
    slices = [];
    hoveredIndex = -1;
    time = 0;
    quadGeo;
    constructor(cfg) {
        this.cfg = {
            density: cfg.density ?? 110,
            tileWorldSize: cfg.tileWorldSize ?? 0.17,
            alpha: cfg.alpha ?? 0.22,
            brighten: cfg.brighten ?? 1.0,
            driftAmp: cfg.driftAmp ?? 0.06,
            driftSpeed: cfg.driftSpeed ?? 0.55,
            liftZ: cfg.liftZ ?? 0.012,
            hoverIn: cfg.hoverIn ?? 0.12,
            hoverOut: cfg.hoverOut ?? 0.16,
            ...cfg,
        };
        this.quadGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
        for (let i = 0; i < this.cfg.bindings.length; i++) {
            const b = this.cfg.bindings[i];
            const runtime = this.buildSliceRuntime(b);
            this.slices.push(runtime);
        }
    }
    dispose() {
        for (const s of this.slices) {
            try {
                s.mask.parent?.remove(s.mask);
            }
            catch { }
            try {
                s.inst.parent?.remove(s.inst);
            }
            catch { }
            try {
                s.mat.dispose();
            }
            catch { }
            try {
                s.tex.dispose();
            }
            catch { }
        }
        this.slices.length = 0;
        this.quadGeo.dispose();
    }
    setHovered(index) {
        const idx = (typeof index === "number" && Number.isFinite(index)) ? (index | 0) : -1;
        if (idx === this.hoveredIndex)
            return;
        this.hoveredIndex = idx;
        for (let i = 0; i < this.slices.length; i++) {
            this.slices[i].targetAlpha = (i === idx) ? this.cfg.alpha : 0.0;
        }
    }
    update(dt) {
        this.time += dt;
        const t = this.time;
        // transition rates
        const inLambda = 6.0 / Math.max(1e-3, this.cfg.hoverIn);
        const outLambda = 6.0 / Math.max(1e-3, this.cfg.hoverOut);
        for (let i = 0; i < this.slices.length; i++) {
            const s = this.slices[i];
            const lambda = (s.targetAlpha > s.currentAlpha) ? inLambda : outLambda;
            s.currentAlpha = smoothDamp(s.currentAlpha, s.targetAlpha, lambda, dt);
            s.uAlpha.value = s.currentAlpha;
            // animate shader
            s.mat.uniforms.uTime.value = t;
            s.mat.uniforms.uCamRight.value.setFromMatrixColumn(this.cfg.camera.matrixWorld, 0).normalize();
            s.mat.uniforms.uCamUp.value.setFromMatrixColumn(this.cfg.camera.matrixWorld, 1).normalize();
            // if fully invisible, keep it from affecting depth (subtle perf win)
            s.inst.visible = s.currentAlpha > 0.002;
        }
    }
    // ────────────────────────────────────────────────────────────────────────────
    // Build per-slice: stencil mask + instanced “code tiles” clipped to it
    // ────────────────────────────────────────────────────────────────────────────
    buildSliceRuntime(b) {
        const sliceGeo = b.mesh.geometry;
        // 1) Stencil mask: render slice shape into stencil only.
        const maskMat = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: false,
            opacity: 1,
            depthWrite: false,
            depthTest: true,
            colorWrite: false, // important: don't draw pixels, only stencil
            side: THREE.DoubleSide,
        });
        // Stencil write setup (write ref where slice exists)
        maskMat.stencilWrite = true;
        maskMat.stencilRef = b.stencilRef;
        maskMat.stencilFunc = THREE.AlwaysStencilFunc;
        maskMat.stencilFail = THREE.KeepStencilOp;
        maskMat.stencilZFail = THREE.KeepStencilOp;
        maskMat.stencilZPass = THREE.ReplaceStencilOp;
        const mask = new THREE.Mesh(sliceGeo, maskMat);
        mask.position.copy(b.mesh.position);
        mask.quaternion.copy(b.mesh.quaternion);
        mask.scale.copy(b.mesh.scale);
        // Render just before slice glow so the fill can sit “inside”
        mask.renderOrder = 18;
        // 2) Code texture for this slice label
        const tex = this.makeCodeTextureForLabel(b.label);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 2;
        tex.needsUpdate = true;
        // 3) Shader material for instanced billboards
        const uAlpha = { value: 0.0 };
        const mat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 },
                uTex: { value: tex },
                uAlpha,
                uBrighten: { value: this.cfg.brighten },
                uCamRight: { value: new THREE.Vector3(1, 0, 0) },
                uCamUp: { value: new THREE.Vector3(0, 1, 0) },
                uSize: { value: this.cfg.tileWorldSize },
                uDriftAmp: { value: this.cfg.driftAmp },
                uDriftSpeed: { value: this.cfg.driftSpeed },
            },
            vertexShader: `
        attribute vec3 aCenter;
        attribute float aSeed;
        attribute float aScale;

        varying vec2 vUv;
        varying float vSeed;

        uniform float uTime;
        uniform float uSize;
        uniform float uDriftAmp;
        uniform float uDriftSpeed;

        uniform vec3 uCamRight;
        uniform vec3 uCamUp;

        void main() {
          vUv = uv;
          vSeed = aSeed;

          // gentle drift
          float t = uTime * uDriftSpeed + aSeed * 10.0;
          vec3 drift = vec3(
            sin(t * 1.15) * 0.7 + sin(t * 0.43) * 0.3,
            cos(t * 0.95) * 0.7 + cos(t * 0.37) * 0.3,
            0.0
          ) * uDriftAmp;

          vec3 center = aCenter + drift;

          // billboard quad in world space
          float size = uSize * aScale;
          vec3 right = uCamRight * size;
          vec3 up = uCamUp * size;

          vec3 pos = center + right * (position.x) + up * (position.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
        }
      `,
            fragmentShader: `
        varying vec2 vUv;
        varying float vSeed;

        uniform sampler2D uTex;
        uniform float uAlpha;
        uniform float uBrighten;

        void main() {
          // soft vignette so tiles fade at edges (keeps it subtle)
          vec2 p = vUv * 2.0 - 1.0;
          float r2 = dot(p,p);
          float vignette = smoothstep(1.0, 0.35, r2);

          // sample “code tile”
          // slight per-instance jitter by seed
          vec2 uv = vUv;
          uv.x += fract(vSeed * 13.37);
          uv.y += fract(vSeed * 7.91);

          vec4 tex = texture2D(uTex, uv);

          // boost a bit but keep soft
          float a = tex.a * vignette * uAlpha;

          // If near invisible, kill fragment (reduces overdraw)
          if (a < 0.003) discard;

          vec3 col = tex.rgb * uBrighten;
          gl_FragColor = vec4(col, a);
        }
      `,
        });
        // Stencil test: only draw where mask wrote the ref
        mat.stencilWrite = true;
        mat.stencilRef = b.stencilRef;
        mat.stencilFunc = THREE.EqualStencilFunc;
        mat.stencilFail = THREE.KeepStencilOp;
        mat.stencilZFail = THREE.KeepStencilOp;
        mat.stencilZPass = THREE.KeepStencilOp;
        // 4) Instanced mesh setup
        const count = this.cfg.density;
        const inst = new THREE.InstancedMesh(this.quadGeo, mat, count);
        inst.frustumCulled = false;
        inst.renderOrder = 19; // after mask, before slice core/glow if you want it “inside”
        inst.visible = false;
        // Custom per-instance attributes
        const centers = new Float32Array(count * 3);
        const seeds = new Float32Array(count);
        const scales = new Float32Array(count);
        // Generate points *inside the slice sector* in donut XY,
        // then place them at a stable Z inside thickness.
        const start = wrapAngle0To2PI(b.startRad);
        const end = wrapAngle0To2PI(b.startRad + b.lenRad);
        // We generate in donut center-space, then apply the slice mesh translation
        // by simply offsetting centers by mesh.position (because slice meshes are offset outward).
        const offX = b.mesh.position.x;
        const offY = b.mesh.position.y;
        const offZ = b.mesh.position.z;
        const inner = this.cfg.innerRadius;
        const outer = this.cfg.outerRadius;
        let written = 0;
        let guard = 0;
        while (written < count && guard < count * 30) {
            guard++;
            // radius bias slightly toward the middle (looks cleaner)
            const u = Math.random();
            const r = THREE.MathUtils.lerp(inner, outer, 0.15 + 0.7 * u);
            // pick angle in range (handle wrap)
            const a = this.randomAngleInRange(start, end);
            const x = Math.cos(a) * r;
            const y = Math.sin(a) * r;
            // quick safety: ensure inside slice angular bounds
            const aw = wrapAngle0To2PI(Math.atan2(y, x));
            if (!angleInRange(aw, start, end))
                continue;
            // z: sit slightly above the top surface so it never z-fights
            const z = (this.cfg.thickness * 0.5) + this.cfg.liftZ;
            centers[written * 3 + 0] = x + offX;
            centers[written * 3 + 1] = y + offY;
            centers[written * 3 + 2] = z + offZ;
            const seed = Math.random();
            seeds[written] = seed;
            // smaller tiles feel “more subtle”
            scales[written] = THREE.MathUtils.lerp(0.62, 0.92, Math.random());
            written++;
        }
        inst.geometry.setAttribute("aCenter", new THREE.InstancedBufferAttribute(centers, 3));
        inst.geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
        inst.geometry.setAttribute("aScale", new THREE.InstancedBufferAttribute(scales, 1));
        // Parent into same space as sliceGroup
        this.cfg.parent.add(mask);
        this.cfg.parent.add(inst);
        return {
            mask,
            inst,
            mat,
            uAlpha,
            targetAlpha: 0.0,
            currentAlpha: 0.0,
            tex,
        };
    }
    randomAngleInRange(start, end) {
        const two = Math.PI * 2;
        if (start <= end)
            return THREE.MathUtils.lerp(start, end, Math.random());
        // wrapped range: [start..2pi) U [0..end]
        const span1 = two - start;
        const span2 = end;
        const total = span1 + span2;
        const r = Math.random() * total;
        return (r < span1) ? (start + r) : (r - span1);
    }
    // ────────────────────────────────────────────────────────────────────────────
    // Texture: subtle “code tile” using CanvasTexture
    // ────────────────────────────────────────────────────────────────────────────
    makeCodeTextureForLabel(label) {
        const W = 1024;
        const H = 1024;
        const canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext("2d");
        // background fully transparent
        ctx.clearRect(0, 0, W, H);
        // Choose snippet set based on slice label
        const lines = this.getSnippetLines(label);
        // Typography (subtle)
        ctx.font = "28px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace";
        ctx.textBaseline = "top";
        // Draw repeated blocks with low alpha
        const pad = 48;
        const lineH = 34;
        const blockW = W - pad * 2;
        // “ink” is mostly white but translucent; we’ll rely on additive blend in shader
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        const drawBlock = (ox, oy) => {
            let y = oy;
            for (let i = 0; i < lines.length; i++) {
                const s = lines[i];
                ctx.fillText(s, ox, y, blockW);
                y += lineH;
            }
        };
        // tile the blocks across the texture
        for (let y = 0; y < H; y += 260) {
            for (let x = 0; x < W; x += 420) {
                drawBlock(x + pad, y + pad);
            }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }
    getSnippetLines(label) {
        const k = label.toLowerCase();
        if (k.includes("typescript")) {
            return [
                "type Slice = { label: string; value: number }",
                "const clamp = (v:number)=>Math.max(0,Math.min(1,v))",
                "export class DonutFX { update(dt:number){} }",
                "const mid = a + len * 0.5",
                "mesh.renderOrder = 20",
                "uniforms.uTime.value = t",
            ];
        }
        if (k.includes("three")) {
            return [
                "const geo = new THREE.BufferGeometry()",
                "const mat = new THREE.MeshStandardMaterial({})",
                "const mesh = new THREE.Mesh(geo, mat)",
                "scene.add(mesh)",
                "raycaster.intersectObjects(meshes,false)",
                "renderer.setPixelRatio(devicePixelRatio)",
            ];
        }
        if (k.includes("shader")) {
            return [
                "uniform float uTime;",
                "varying vec2 vUv;",
                "float n = sin(uTime + vUv.x*6.28);",
                "vec3 col = vec3(0.2,0.6,1.0) * n;",
                "gl_FragColor = vec4(col, 1.0);",
                "discard;",
            ];
        }
        if (k.includes("html")) {
            return [
                "<div class='panel'>",
                "  <h3>System Overview</h3>",
                "  <button>Enter</button>",
                "</div>",
                "<span data-role='label'></span>",
            ];
        }
        if (k.includes("css")) {
            return [
                ".chip{ backdrop-filter: blur(10px); }",
                ".label{ letter-spacing: .02em; }",
                ".panel{ border-radius: 18px; }",
                ".glow{ mix-blend-mode: screen; }",
                "@media (prefers-reduced-motion: reduce){}",
            ];
        }
        // JSON fallback
        return [
            "{",
            "  \"label\": \"JSON\",",
            "  \"value\": 6,",
            "  \"color\": \"#b85cff\"",
            "}",
            "\"sliceGapDeg\": 2.2",
        ];
    }
}
