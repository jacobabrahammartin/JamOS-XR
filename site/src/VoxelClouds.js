/*──────────────────────────────────────────────────────────────────────────────
  VoxelClouds.ts • High-performance voxelized clouds for Three.js (TypeScript)
  - HYBRID ENGINE: Procedural Architecture + OBJ Models
  - FEATURES: Pulse/Glow Animation + Infinite Travel + Solid/Wire Rendering
  - NEW: Per-Voxel "Light Show" (GPU-based Independent Pulsing)
  - UPDATED: Stratified "Lane" Logic for even Left/Center/Right distribution
──────────────────────────────────────────────────────────────────────────────*/
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
/* #region Global Temp Variables (Performance) */
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _col = new THREE.Color();
/* #endregion */
/* #region RNG */
class RNG {
    s;
    constructor(seed) { this.s = (seed >>> 0) || 1234567; }
    next() {
        let x = this.s;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        this.s = x >>> 0;
        return (this.s & 0xffffffff) / 0x100000000;
    }
    range(min, max) { return min + (max - min) * this.next(); }
    int(min, max) { return Math.floor(this.range(min, max + 1)); }
    pick(arr) {
        if (!arr || arr.length === 0)
            return undefined;
        return arr[this.int(0, Math.max(0, arr.length - 1))];
    }
}
function clampInt(v, min, max) { return Math.max(min, Math.min(max, v)); }
/* #endregion */
/* #region Instanced Edge Lines */
class InstancedEdgeLines extends THREE.LineSegments {
    count;
    a0;
    a1;
    a2;
    a3;
    constructor(baseEdges, count, color = 0x000000, opacity = 0.9) {
        const safeCount = Math.max(1, count); // Prevent 0-length buffer creation
        const g = new THREE.InstancedBufferGeometry();
        if (baseEdges.index)
            g.setIndex(baseEdges.index.clone());
        for (const name of Object.keys(baseEdges.attributes)) {
            const attr = baseEdges.attributes[name];
            g.setAttribute(name, attr.clone());
        }
        const a0 = new THREE.InstancedBufferAttribute(new Float32Array(safeCount * 4), 4);
        const a1 = new THREE.InstancedBufferAttribute(new Float32Array(safeCount * 4), 4);
        const a2 = new THREE.InstancedBufferAttribute(new Float32Array(safeCount * 4), 4);
        const a3 = new THREE.InstancedBufferAttribute(new Float32Array(safeCount * 4), 4);
        a0.setUsage(THREE.StaticDrawUsage);
        a1.setUsage(THREE.StaticDrawUsage);
        a2.setUsage(THREE.StaticDrawUsage);
        a3.setUsage(THREE.StaticDrawUsage);
        g.setAttribute("instanceMatrix0", a0);
        g.setAttribute("instanceMatrix1", a1);
        g.setAttribute("instanceMatrix2", a2);
        g.setAttribute("instanceMatrix3", a3);
        g.instanceCount = count;
        const m = new THREE.ShaderMaterial({
            transparent: true, depthTest: true, depthWrite: false,
            uniforms: {
                uColor: { value: new THREE.Color(color) },
                uOpacity: { value: opacity }
            },
            vertexShader: `
        attribute vec4 instanceMatrix0; attribute vec4 instanceMatrix1;
        attribute vec4 instanceMatrix2; attribute vec4 instanceMatrix3;
        
        void main() {
          mat4 im = mat4(instanceMatrix0, instanceMatrix1, instanceMatrix2, instanceMatrix3);
          gl_Position = projectionMatrix * modelViewMatrix * im * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uColor; uniform float uOpacity;
        void main() { gl_FragColor = vec4(uColor, uOpacity); }
      `,
        });
        super(g, m);
        this.count = safeCount;
        this.a0 = a0;
        this.a1 = a1;
        this.a2 = a2;
        this.a3 = a3;
        this.frustumCulled = false;
        if (count === 0)
            this.visible = false;
    }
    setMatrixAt(index, mat) {
        if (index >= this.count)
            return;
        const e = mat.elements;
        const o = index * 4;
        this.a0.setXYZW(o / 4, e[0], e[1], e[2], e[3]);
        this.a1.setXYZW(o / 4, e[4], e[5], e[6], e[7]);
        this.a2.setXYZW(o / 4, e[8], e[9], e[10], e[11]);
        this.a3.setXYZW(o / 4, e[12], e[13], e[14], e[15]);
    }
    finalizeMatrices() {
        this.a0.needsUpdate = true;
        this.a1.needsUpdate = true;
        this.a2.needsUpdate = true;
        this.a3.needsUpdate = true;
    }
    disposeSelf() {
        this.geometry.dispose();
        this.material.dispose();
    }
}
const TETRIS_SHAPES = [
    [{ u: 0, v: 0 }, { u: 1, v: 0 }, { u: 2, v: 0 }, { u: 3, v: 0 }],
    [{ u: 0, v: 0 }, { u: 1, v: 0 }, { u: 0, v: 1 }, { u: 1, v: 1 }],
    [{ u: 0, v: 0 }, { u: -1, v: 0 }, { u: 1, v: 0 }, { u: 0, v: 1 }],
    [{ u: 0, v: 0 }, { u: 1, v: 0 }, { u: 2, v: 0 }, { u: 2, v: 1 }],
    [{ u: 0, v: 0 }, { u: 1, v: 0 }, { u: 2, v: 0 }, { u: 0, v: 1 }],
    [{ u: 0, v: 0 }, { u: 1, v: 0 }, { u: 0, v: 1 }, { u: -1, v: 1 }],
    [{ u: 0, v: 0 }, { u: -1, v: 0 }, { u: 0, v: 1 }, { u: 1, v: 1 }],
];
function rotateCell90(c) { return { u: -c.v, v: c.u }; }
function rotateShape(shape, times90) {
    if (!shape)
        return [];
    let out = shape.map((c) => ({ u: c.u, v: c.v }));
    const t = ((times90 % 4) + 4) % 4;
    for (let i = 0; i < t; i++)
        out = out.map(rotateCell90);
    return out;
}
function shiftShapeToOutward(shape) {
    let minV = Infinity;
    for (const c of shape)
        minV = Math.min(minV, c.v);
    if (!isFinite(minV))
        return shape;
    return shape.map((c) => ({ u: c.u, v: c.v - minV }));
}
function mapUVToXZ(u, v, dir) {
    switch (dir) {
        case "x+": return { dx: +v, dz: +u };
        case "x-": return { dx: -v, dz: +u };
        case "z+": return { dx: +u, dz: +v };
        case "z-": return { dx: +u, dz: -v };
    }
}
/* #endregion */
export class VoxelCloudSystem {
    group = new THREE.Group();
    clouds = [];
    params;
    rng;
    enabled = true;
    sharedGeo;
    sharedEdgeGeo;
    solidTemplate;
    totalTime = 0;
    objLoader = new OBJLoader();
    modelPrefabs = [];
    modelsReady = false;
    modelsPromise = null;
    scene;
    constructor(scene, params = {}) {
        this.scene = scene;
        this.params = {
            cloudCount: 10,
            modelCount: 0,
            maxInstancesPerCloud: 500,
            cubeSize: 0.15,
            grid: { x: 20, y: 12, z: 20 },
            baseWidth: 10,
            baseDepth: 6,
            tetrisSprawl: 0.9,
            verticalHeight: 4,
            cloudScale: 1.0,
            areaSize: 160,
            zRange: [5, -35], yRange: [0, 5],
            speedRange: [0.5, 1.5],
            wobbleAmp: 0.15, wobbleSpeed: [0.2, 0.5],
            colorTop: 0xffffff, colorBottom: 0xffffff, brighten: 1.0,
            glowBoost: 0.65, glowMin: 0.2, pulseSpeed: [0.5, 1.5],
            mistDensity: 0.02,
            seed: 999, enabled: true, driftAxis: "z", nearZ: 2.0,
            wireframe: true, opacity: 0.85,
            modelUrls: [], modelScale: 1.0, modelRotateY: true, modelWireOverlay: true,
            ...params,
        };
        if (!this.params.xRange)
            this.params.xRange = [-this.params.areaSize * 0.5, this.params.areaSize * 0.5];
        this.enabled = !!this.params.enabled;
        this.rng = new RNG(this.params.seed >>> 0);
        this.sharedGeo = new THREE.BoxGeometry(1, 1, 1);
        this.sharedEdgeGeo = new THREE.EdgesGeometry(this.sharedGeo);
        // ★ STABLE MIST + PER-VOXEL PULSE CONFIGURATION
        this.solidTemplate = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xffffff,
            emissiveIntensity: 1.0,
            roughness: 1.0,
            metalness: 0.0,
            flatShading: true,
            fog: true,
            vertexColors: true,
            transparent: (this.params.opacity ?? 1.0) < 1.0,
            opacity: this.params.opacity ?? 1.0,
        });
        // ★ SHADER INJECTION
        this.solidTemplate.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = { value: 0 };
            shader.uniforms.uMistDensity = { value: this.params.mistDensity ?? 0.02 };
            shader.uniforms.uGlowMin = { value: this.params.glowMin ?? 0.2 };
            shader.uniforms.uGlowMax = { value: this.params.glowBoost ?? 0.65 };
            const pSpeed = this.params.pulseSpeed || [0.5, 1.5];
            shader.uniforms.uPulseSpeed = { value: (pSpeed[0] + pSpeed[1]) * 0.5 };
            this.solidTemplate.userData.shader = shader;
            shader.vertexShader = `
          uniform float uTime;
          uniform float uPulseSpeed;
          uniform float uGlowMin;
          uniform float uGlowMax;
          varying float vPulseIntensity;
          ${shader.vertexShader}
        `;
            shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vec3 iPos = vec3(instanceMatrix[3].x, instanceMatrix[3].y, instanceMatrix[3].z);
          float hash = fract(sin(dot(iPos, vec3(12.9898, 78.233, 45.543))) * 43758.5453);
          float pulse = 0.5 + 0.5 * sin(uTime * uPulseSpeed + hash * 6.2831);
          vPulseIntensity = mix(uGlowMin, uGlowMax, pulse);
          `);
            shader.fragmentShader = `
          uniform float uMistDensity;
          varying float vPulseIntensity;
          ${shader.fragmentShader}
        `;
            shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          totalEmissiveRadiance *= vPulseIntensity; 
          `);
            shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
            #ifdef USE_FOG
              float fogFactor = 0.0;
              float cloudMist = uMistDensity; 
              float fogDepth = gl_FragCoord.z / gl_FragCoord.w;
              fogFactor = 1.0 - exp( - cloudMist * cloudMist * fogDepth * fogDepth );
              gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
            #endif
            `);
        };
        this.group.frustumCulled = false;
        this.scene.add(this.group);
        this.rebuild();
    }
    setEnabled(v) {
        this.enabled = v;
        this.group.visible = v;
    }
    setSpeedMultiplier(mult) {
        for (const c of this.clouds)
            c.speed *= mult;
    }
    reseed(seed) {
        this.params.seed = seed >>> 0;
        this.rng = new RNG(this.params.seed);
        this.rebuild();
    }
    updateParams(patch) {
        Object.assign(this.params, patch);
        if (!this.params.xRange)
            this.params.xRange = [-this.params.areaSize * 0.5, this.params.areaSize * 0.5];
        const sh = this.solidTemplate.userData.shader;
        if (sh) {
            if (patch.mistDensity !== undefined)
                sh.uniforms.uMistDensity.value = patch.mistDensity;
            if (patch.glowMin !== undefined)
                sh.uniforms.uGlowMin.value = patch.glowMin;
            if (patch.glowBoost !== undefined)
                sh.uniforms.uGlowMax.value = patch.glowBoost;
            if (patch.pulseSpeed !== undefined) {
                sh.uniforms.uPulseSpeed.value = (patch.pulseSpeed[0] + patch.pulseSpeed[1]) * 0.5;
            }
            for (const c of this.clouds) {
                if (c.meshSolid && c.meshSolid.material.userData.shader) {
                    const cSh = c.meshSolid.material.userData.shader;
                    cSh.uniforms.uMistDensity.value = sh.uniforms.uMistDensity.value;
                    cSh.uniforms.uGlowMin.value = sh.uniforms.uGlowMin.value;
                    cSh.uniforms.uGlowMax.value = sh.uniforms.uGlowMax.value;
                    cSh.uniforms.uPulseSpeed.value = sh.uniforms.uPulseSpeed.value;
                }
            }
        }
        if (patch.opacity !== undefined) {
            this.solidTemplate.opacity = this.params.opacity ?? 1.0;
            this.solidTemplate.transparent = (this.params.opacity ?? 1.0) < 1.0;
        }
        const structural = patch.grid !== undefined || patch.cubeSize !== undefined ||
            patch.baseWidth !== undefined || patch.baseDepth !== undefined ||
            patch.cloudCount !== undefined || patch.modelCount !== undefined ||
            patch.tetrisSprawl !== undefined || patch.verticalHeight !== undefined ||
            patch.opacity !== undefined;
        if (structural)
            this.rebuild();
    }
    pullAllIntoView(zNear = -4, zFar = -2) {
        if (!this.params.xRange)
            return;
        const x0 = this.params.xRange[0], x1 = this.params.xRange[1];
        for (const c of this.clouds) {
            c.group.position.x = this.rng.range(x0, x1);
            c.group.position.z = this.rng.range(Math.min(zNear, zFar), Math.max(zNear, zFar));
        }
    }
    update(dt) {
        if (!this.enabled)
            return;
        this.totalTime += dt;
        const sh = this.solidTemplate.userData.shader;
        if (sh)
            sh.uniforms.uTime.value = this.totalTime;
        for (const c of this.clouds) {
            if (c.meshSolid && c.meshSolid.material.userData.shader) {
                c.meshSolid.material.userData.shader.uniforms.uTime.value = this.totalTime;
            }
        }
        const zStart = this.params.zRange[0], zEnd = this.params.zRange[1];
        const isMovingForward = (zEnd - zStart) < 0;
        for (const c of this.clouds) {
            if (!c.active)
                continue;
            c.group.position.addScaledVector(c.velocity, dt);
            let needsReset = false;
            if (isMovingForward) {
                if (c.group.position.z < zEnd)
                    needsReset = true;
            }
            else {
                if (c.group.position.z > zEnd)
                    needsReset = true;
            }
            if (needsReset)
                this.resetCloudPhysics(c, false);
            c.group.position.y = THREE.MathUtils.clamp(c.group.position.y, this.params.yRange[0], this.params.yRange[1]);
            c.wobblePhase += c.wobbleSpeed * dt;
            c.group.position.y += Math.sin(c.wobblePhase) * (c.wobbleAmp * dt);
        }
    }
    dispose() {
        this.clearClouds();
        this.sharedGeo.dispose();
        this.sharedEdgeGeo.dispose();
        this.solidTemplate.dispose();
        this.group.removeFromParent();
    }
    clearClouds() {
        for (const c of this.clouds) {
            if (c.meshWire)
                c.meshWire.disposeSelf();
            if (c.meshSolid) {
                c.meshSolid.material.dispose();
                c.meshSolid.geometry.dispose();
            }
            c.group.removeFromParent();
        }
        this.clouds.length = 0;
    }
    rebuild() {
        if (this.params.modelUrls && this.params.modelUrls.length > 0 && !this.modelsReady) {
            if (!this.modelsPromise)
                this.modelsPromise = this.loadModels();
            void this.modelsPromise.then(() => {
                this.modelsReady = true;
                this.rebuild();
            });
        }
        this.clearClouds();
        for (let i = 0; i < this.params.cloudCount; i++) {
            const built = this.buildStructuredCloud();
            const group = new THREE.Group();
            if (built.meshSolid)
                group.add(built.meshSolid);
            if (built.meshWire)
                group.add(built.meshWire);
            this.finalizeCloud(group, built.meshSolid, i); // ★ PASS INDEX
        }
        if (this.modelsReady && this.modelPrefabs.length > 0) {
            for (let i = 0; i < this.params.modelCount; i++) {
                const prefab = this.modelPrefabs[i % this.modelPrefabs.length];
                const g = prefab.root.clone(true);
                if (this.params.modelRotateY)
                    g.rotation.y = this.rng.range(0, Math.PI * 2);
                let meshSolid = undefined;
                g.traverse((o) => { if (o.isMesh && !o.isLineSegments)
                    meshSolid = o; });
                this.finalizeCloud(g, meshSolid, this.params.cloudCount + i); // ★ PASS INDEX
            }
        }
    }
    finalizeCloud(group, meshSolid, index) {
        if (meshSolid && meshSolid.material.isMeshStandardMaterial) {
            meshSolid.material = meshSolid.material.clone();
            meshSolid.material.onBeforeCompile = this.solidTemplate.onBeforeCompile;
            meshSolid.material.needsUpdate = true;
        }
        const cloud = {
            group, meshSolid: meshSolid, meshWire: undefined, count: 0, speed: 0,
            basePosition: new THREE.Vector3(), velocity: new THREE.Vector3(), active: true,
            wobbleAmp: 0, wobbleSpeed: 0, wobblePhase: 0, pulseSpeed: 0,
            index: index // ★ STORE INDEX
        };
        this.resetCloudPhysics(cloud, true);
        group.scale.setScalar(this.params.cloudScale ?? 1.0);
        this.group.add(group);
        this.clouds.push(cloud);
    }
    resetCloudPhysics(cloud, scatter) {
        const p = this.params;
        // ★ STRATIFIED LANE LOGIC
        // 1. Calculate safe bounds
        const rangeWidth = (p.xRange[1] - p.xRange[0]);
        const lanes = 3; // Left, Center, Right
        const laneWidth = rangeWidth / lanes;
        // 2. Assign lane based on index (0=Left, 1=Center, 2=Right)
        const lane = cloud.index % lanes;
        // 3. Add bleed so they aren't perfect stripes (20% bleed)
        const bleed = laneWidth * 0.2;
        const xMin = p.xRange[0] + (lane * laneWidth) - bleed;
        const xMax = p.xRange[0] + ((lane + 1) * laneWidth) + bleed;
        // 4. Generate X
        let x = this.rng.range(xMin, xMax);
        // 5. Clamp to global world bounds just in case
        x = THREE.MathUtils.clamp(x, p.xRange[0], p.xRange[1]);
        const y = this.rng.range(p.yRange[0], p.yRange[1]);
        const zStart = p.zRange[0], zEnd = p.zRange[1];
        const z = scatter ? this.rng.range(Math.min(zStart, zEnd), Math.max(zStart, zEnd)) : zStart;
        cloud.basePosition.set(x, y, z);
        cloud.group.position.copy(cloud.basePosition);
        const dir = new THREE.Vector3(0, 0, zEnd - zStart).normalize();
        const speed = this.rng.range(p.speedRange[0], p.speedRange[1]);
        cloud.velocity.copy(dir).multiplyScalar(speed);
        // ★ Add tiny X drift for organic feel
        cloud.velocity.x = this.rng.range(-0.05, 0.05) * speed;
        cloud.speed = speed;
        cloud.wobbleAmp = p.wobbleAmp * this.rng.range(0.8, 1.2);
        cloud.wobbleSpeed = this.rng.range(p.wobbleSpeed[0], p.wobbleSpeed[1]);
        cloud.wobblePhase = this.rng.range(0, Math.PI * 2);
        const pSpeedMin = p.pulseSpeed ? p.pulseSpeed[0] : 0.5;
        const pSpeedMax = p.pulseSpeed ? p.pulseSpeed[1] : 1.5;
        cloud.pulseSpeed = this.rng.range(pSpeedMin, pSpeedMax);
    }
    /* #region GENERATOR (Safe) */
    buildStructuredCloud() {
        const p = this.params;
        const max = p.maxInstancesPerCloud ?? 1000;
        const size = p.cubeSize;
        const grid = p.grid;
        const overlapScale = 1.01;
        const occupied = new Set();
        const positions = [];
        const keyOf = (x, y, z) => `${x},${y},${z}`;
        const inBounds = (x, y, z) => x >= 0 && x < grid.x && y >= 0 && y < grid.y && z >= 0 && z < grid.z;
        const has = (x, y, z) => occupied.has(keyOf(x, y, z));
        const addVoxel = (x, y, z) => {
            if (!inBounds(x, y, z))
                return false;
            const k = keyOf(x, y, z);
            if (occupied.has(k))
                return false;
            if (positions.length >= max)
                return false;
            occupied.add(k);
            positions.push({ x, y, z });
            return true;
        };
        const isFaceAdjacentToOccupied = (x, y, z) => {
            return (has(x + 1, y, z) || has(x - 1, y, z) || has(x, y + 1, z) || has(x, y - 1, z) || has(x, y, z + 1) || has(x, y, z - 1));
        };
        const cx = Math.floor(grid.x / 2), cy = Math.floor(grid.y / 2), cz = Math.floor(grid.z / 2);
        const baseW = clampInt(p.baseWidth, 1, grid.x - 2);
        const baseD = clampInt(p.baseDepth, 1, grid.z - 2);
        const minX = clampInt(cx - Math.floor(baseW / 2), 1, grid.x - 2);
        const maxX = clampInt(cx + Math.ceil(baseW / 2), 1, grid.x - 2);
        const minZ = clampInt(cz - Math.floor(baseD / 2), 1, grid.z - 2);
        const maxZ = clampInt(cz + Math.ceil(baseD / 2), 1, grid.z - 2);
        for (let x = minX; x <= maxX; x++)
            for (let z = minZ; z <= maxZ; z++)
                addVoxel(x, cy, z);
        if (positions.length === 0)
            return { meshSolid: undefined, meshWire: undefined };
        const basePerimeter = [];
        for (let x = minX; x <= maxX; x++) {
            basePerimeter.push({ x, z: minZ, dir: "z-" });
            basePerimeter.push({ x, z: maxZ, dir: "z+" });
        }
        for (let z = minZ; z <= maxZ; z++) {
            basePerimeter.push({ x: minX, z, dir: "x-" });
            basePerimeter.push({ x: maxX, z, dir: "x+" });
        }
        const perimeterLen = 2 * (baseW + baseD);
        const targetBlocks = clampInt(Math.floor(perimeterLen * (p.tetrisSprawl * 0.9)), 0, 9999);
        const maxAttempts = Math.max(50, targetBlocks * 8);
        const tryPlaceTetromino = () => {
            if (!basePerimeter || basePerimeter.length === 0)
                return false;
            const anchor = this.rng.pick(basePerimeter);
            if (!anchor)
                return false;
            const rot = this.rng.int(0, 3);
            const rawShape = this.rng.pick(TETRIS_SHAPES);
            if (!rawShape)
                return false;
            const shape = shiftShapeToOutward(rotateShape(rawShape, rot));
            const worldCells = [];
            for (const c of shape) {
                const { dx, dz } = mapUVToXZ(c.u, c.v, anchor.dir);
                worldCells.push({ x: anchor.x + dx, y: cy, z: anchor.z + dz });
            }
            for (const wc of worldCells)
                if (!inBounds(wc.x, wc.y, wc.z))
                    return false;
            const toAdd = worldCells.filter((c) => !(c.x === anchor.x && c.z === anchor.z && c.y === cy));
            if (!has(anchor.x, cy, anchor.z))
                return false;
            for (const c of toAdd)
                if (has(c.x, c.y, c.z))
                    continue;
            let progress = true, safety = 0, newCount = 0;
            const pending = toAdd.slice();
            while (progress && pending.length > 0 && safety++ < 32) {
                progress = false;
                for (let i = pending.length - 1; i >= 0; i--) {
                    const c = pending[i];
                    if (has(c.x, c.y, c.z)) {
                        pending.splice(i, 1);
                        continue;
                    }
                    if (isFaceAdjacentToOccupied(c.x, c.y, c.z)) {
                        if (addVoxel(c.x, c.y, c.z))
                            newCount++;
                        pending.splice(i, 1);
                        progress = true;
                    }
                }
            }
            return newCount > 0;
        };
        let placedBlocks = 0;
        for (let a = 0; a < maxAttempts && placedBlocks < targetBlocks && positions.length < max; a++) {
            if (tryPlaceTetromino())
                placedBlocks++;
        }
        const basePlaneCells = positions.filter(v => v.y === cy);
        const FOOTPRINTS = [
            [{ dx: 0, dz: 0 }], [{ dx: 0, dz: 0 }, { dx: 1, dz: 0 }],
            [{ dx: 0, dz: 0 }, { dx: 1, dz: 0 }, { dx: 0, dz: 1 }],
            [{ dx: 0, dz: 0 }, { dx: 1, dz: 0 }, { dx: 0, dz: 1 }, { dx: 1, dz: 1 }],
        ];
        const rotateFootprint90 = (fp, times) => {
            let out = fp.map((c) => ({ dx: c.dx, dz: c.dz }));
            const t = ((times % 4) + 4) % 4;
            for (let i = 0; i < t; i++)
                out = out.map((c) => ({ dx: -c.dz, dz: c.dx }));
            let minDX = Infinity, minDZ = Infinity;
            for (const c of out) {
                minDX = Math.min(minDX, c.dx);
                minDZ = Math.min(minDZ, c.dz);
            }
            return out.map((c) => ({ dx: c.dx - minDX, dz: c.dz - minDZ }));
        };
        const extrusionCount = clampInt(Math.floor((basePlaneCells.length * 0.18) * (p.tetrisSprawl * 0.8 + 0.4)), 0, 9999);
        const extrusionAttempts = Math.max(50, extrusionCount * 10);
        let placedExtrusions = 0;
        for (let a = 0; a < extrusionAttempts && placedExtrusions < extrusionCount && positions.length < max; a++) {
            const attach = this.rng.pick(basePlaneCells);
            if (!attach)
                continue;
            const fpRaw = this.rng.pick(FOOTPRINTS);
            if (!fpRaw)
                continue;
            const fp = rotateFootprint90(fpRaw, this.rng.int(0, 3));
            let supported = true;
            const footprintWorld = [];
            for (const c of fp) {
                const x = attach.x + c.dx, z = attach.z + c.dz;
                if (!inBounds(x, cy, z) || !has(x, cy, z)) {
                    supported = false;
                    break;
                }
                footprintWorld.push({ x, z });
            }
            if (!supported)
                continue;
            const h = clampInt(this.rng.int(1, p.verticalHeight), 1, grid.y - 2);
            for (const f of footprintWorld) {
                for (let yy = 1; yy <= h; yy++) {
                    if (positions.length < max)
                        addVoxel(f.x, cy + yy, f.z);
                    if (positions.length < max)
                        addVoxel(f.x, cy - yy, f.z);
                }
            }
            placedExtrusions++;
        }
        const count = positions.length;
        const cubesSolid = [];
        const colors = [];
        const colTop = new THREE.Color(p.colorTop), colBottom = new THREE.Color(p.colorBottom);
        for (let i = 0; i < count; i++) {
            const pos = positions[i];
            _pos.set((pos.x - cx) * size, (pos.y - cy) * size, (pos.z - cz) * size);
            _scale.set(size * overlapScale, size * overlapScale, size * overlapScale);
            _mat4.compose(_pos, _quat, _scale);
            cubesSolid.push(_mat4.clone());
            const t = THREE.MathUtils.clamp((pos.y - (cy - grid.y * 0.5)) / grid.y, 0, 1);
            _col.copy(colBottom).lerp(colTop, t).multiplyScalar(p.brighten);
            colors.push(_col.clone());
        }
        const meshSolid = new THREE.InstancedMesh(this.sharedGeo, this.solidTemplate, count);
        meshSolid.instanceMatrix.setUsage(THREE.StaticDrawUsage);
        meshSolid.castShadow = false;
        meshSolid.receiveShadow = true;
        for (let i = 0; i < count; i++) {
            meshSolid.setMatrixAt(i, cubesSolid[i]);
            meshSolid.setColorAt(i, colors[i]);
        }
        meshSolid.instanceMatrix.needsUpdate = true;
        if (meshSolid.instanceColor)
            meshSolid.instanceColor.needsUpdate = true;
        let meshWire = undefined;
        if (p.wireframe !== false) {
            meshWire = new InstancedEdgeLines(this.sharedEdgeGeo, count, 0x000000, 0.9);
            for (let i = 0; i < count; i++)
                meshWire.setMatrixAt(i, cubesSolid[i]);
            meshWire.finalizeMatrices();
        }
        return { meshSolid, meshWire };
    }
    /* #endregion */
    /* #region Models */
    async loadModels() {
        if (!this.params.modelUrls || this.params.modelUrls.length === 0)
            return;
        const urls = this.params.modelUrls.slice();
        const loaded = [];
        for (const url of urls) {
            try {
                const g = await this.objLoader.loadAsync(url);
                // Archived OBJ exports can contain a header only; never instantiate an empty prefab.
                if (g.getObjectByProperty("isMesh", true))
                    loaded.push(g);
            }
            catch (e) {
                console.warn("[VoxelClouds] Failed to load OBJ:", url, e);
            }
        }
        this.modelPrefabs.length = 0;
        for (const raw of loaded) {
            const prefab = this.prepareModelPrefab(raw);
            this.modelPrefabs.push(prefab);
        }
    }
    prepareModelPrefab(src) {
        const root = src.clone(true);
        const box = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        box.getCenter(center);
        root.traverse((o) => { if (o.position?.sub)
            o.position.sub(center); });
        const s = this.params.modelScale ?? 1.0;
        root.scale.setScalar(s);
        const solidMat = this.solidTemplate.clone();
        solidMat.emissiveIntensity = this.solidTemplate.emissiveIntensity;
        const wireMat = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.9, depthWrite: false });
        root.traverse((obj) => {
            if (obj.isMesh) {
                const mesh = obj;
                mesh.material = solidMat;
                if (this.params.modelWireOverlay) {
                    const wire = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), wireMat);
                    wire.frustumCulled = false;
                    mesh.add(wire);
                }
            }
        });
        const bb = new THREE.Box3().setFromObject(root);
        return { root, bbox: bb, width: bb.max.x - bb.min.x, depth: bb.max.z - bb.min.z };
    }
}
