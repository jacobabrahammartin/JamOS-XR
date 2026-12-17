import * as THREE from "three";
const BASE_GRID_SIZE = 96;
const BASE_GRID_DIVISIONS = 192;
const BASE_GRID_STEP = BASE_GRID_SIZE / BASE_GRID_DIVISIONS;
const BASE_GRID_STEP_INVERSE = 1 / BASE_GRID_STEP;
const BASE_GRID_FADE_START = 34;
const BASE_GRID_FADE_END = BASE_GRID_SIZE * 0.5 - 1;
const BASE_GRID_AXIS_EPSILON = 0.01;
const BASE_GRID_AXIS_COLOR = 0x5be7ff;
const BASE_GRID_LINE_COLOR = 0x1c557d;
export class XRBackgroundManager {
    root = new THREE.Group();
    grid;
    sky;
    stars;
    viewerWorldPosition = new THREE.Vector3();
    gridAxisColor = new THREE.Color(BASE_GRID_AXIS_COLOR);
    gridLineColor = new THREE.Color(BASE_GRID_LINE_COLOR);
    gridAnchorCellX = 0;
    gridAnchorCellZ = 0;
    floorY = 0;
    gridFloorLift = 0.015;
    constructor() {
        this.root.name = "XRBackgroundRoot";
        this.root.renderOrder = -1000;
        // Pass 69.193: BaseGridFloor remains one GridHelper, one material and one
        // draw. The larger geometry keeps the original 0.5 m spacing, while the
        // grid is translated only in exact spacing increments so the overlapping
        // world-space lattice never slides beneath the user.
        this.grid = new THREE.GridHelper(BASE_GRID_SIZE, BASE_GRID_DIVISIONS, BASE_GRID_AXIS_COLOR, BASE_GRID_LINE_COLOR);
        this.grid.name = "JAMOS_XR_BASE_GRID_FLOOR";
        // AR/VR floor grid shares the exact floor model used by the spotlight.
        // A tiny lift prevents z-fighting while keeping the user visually standing
        // on the grid instead of seeing a second floor below the spotlight plane.
        this.grid.position.set(0, this.floorY + this.gridFloorLift, 0);
        this.grid.matrixAutoUpdate = false;
        this.grid.updateMatrix();
        const gridMaterial = this.grid.material;
        gridMaterial.transparent = true;
        gridMaterial.opacity = 0.55;
        gridMaterial.depthWrite = false;
        gridMaterial.depthTest = true;
        gridMaterial.toneMapped = false;
        this.configureEndlessBaseGrid(gridMaterial);
        this.grid.renderOrder = -999;
        this.root.add(this.grid);
        const skyGeo = new THREE.SphereGeometry(40, 32, 16);
        const skyMat = new THREE.MeshBasicMaterial({ color: 0x061c38, side: THREE.BackSide, transparent: true, opacity: 0.62, depthWrite: false, depthTest: true, toneMapped: false });
        this.sky = new THREE.Mesh(skyGeo, skyMat);
        this.sky.renderOrder = -1000;
        this.root.add(this.sky);
        const starGeo = new THREE.BufferGeometry();
        const positions = new Float32Array(600 * 3);
        for (let i = 0; i < 600; i++) {
            const r = 12 + Math.random() * 20;
            const a = Math.random() * Math.PI * 2;
            const y = (Math.random() - 0.5) * 12;
            positions[i * 3 + 0] = Math.cos(a) * r;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = Math.sin(a) * r;
        }
        starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xa7edff, size: 0.027, transparent: true, opacity: 0.68, depthWrite: false, depthTest: true, toneMapped: false }));
        this.stars.renderOrder = -998;
        this.root.add(this.stars);
    }
    setFloorY(y) {
        if (!Number.isFinite(y) || y === this.floorY)
            return;
        this.floorY = y;
        this.grid.position.y = this.floorY + this.gridFloorLift;
        this.grid.updateMatrix();
    }
    setMode(mode) {
        if (mode === "desktop") {
            this.root.visible = false;
            this.sky.material.opacity = 0;
            this.grid.material.opacity = 0;
            this.stars.material.opacity = 0;
            return;
        }
        this.root.visible = true;
        // Pass 25: the horizon layer must read as an environment behind the scene,
        // not as a black/dark foreground mask. AR stays passthrough-subtle; VR keeps
        // a luminous blue horizon without occluding Skills/SectionVisuals.
        this.sky.material.opacity = mode === "ar" ? 0.025 : 0.62;
        this.grid.material.opacity = mode === "ar" ? 0.34 : 0.55;
        this.stars.material.opacity = mode === "ar" ? 0.30 : 0.68;
    }
    update(dt, viewerCamera) {
        this.stars.rotation.y += dt * 0.01;
        this.sky.rotation.y += dt * 0.004;
        if (!viewerCamera || !this.root.visible)
            return;
        viewerCamera.getWorldPosition(this.viewerWorldPosition);
        const nextCellX = Math.round(this.viewerWorldPosition.x * BASE_GRID_STEP_INVERSE);
        const nextCellZ = Math.round(this.viewerWorldPosition.z * BASE_GRID_STEP_INVERSE);
        if (nextCellX === this.gridAnchorCellX &&
            nextCellZ === this.gridAnchorCellZ) {
            return;
        }
        this.gridAnchorCellX = nextCellX;
        this.gridAnchorCellZ = nextCellZ;
        this.grid.position.x = nextCellX * BASE_GRID_STEP;
        this.grid.position.z = nextCellZ * BASE_GRID_STEP;
        this.grid.updateMatrix();
    }
    dispose() {
        this.grid.geometry.dispose();
        this.grid.material.dispose();
        this.sky.geometry.dispose();
        this.sky.material.dispose();
        this.stars.geometry.dispose();
        this.stars.material.dispose();
    }
    configureEndlessBaseGrid(material) {
        const position = this.grid.geometry.getAttribute("position");
        const lineAxis = new Float32Array(position.count);
        // GridHelper emits four vertices per division: two for the X-running line,
        // then two for the Z-running line. This one-time attribute lets the existing
        // material keep the bright world-origin axes stable while the helper tiles.
        for (let vertex = 0; vertex + 3 < lineAxis.length; vertex += 4) {
            lineAxis[vertex] = 0;
            lineAxis[vertex + 1] = 0;
            lineAxis[vertex + 2] = 1;
            lineAxis[vertex + 3] = 1;
        }
        this.grid.geometry.setAttribute("jamosGridAxis", new THREE.BufferAttribute(lineAxis, 1));
        const fadeStartSquared = BASE_GRID_FADE_START * BASE_GRID_FADE_START;
        const fadeEndSquared = BASE_GRID_FADE_END * BASE_GRID_FADE_END;
        const axisColor = this.gridAxisColor;
        const lineColor = this.gridLineColor;
        material.onBeforeCompile = (shader) => {
            shader.uniforms.jamosGridAxisColor = { value: axisColor };
            shader.uniforms.jamosGridLineColor = { value: lineColor };
            shader.vertexShader = shader.vertexShader
                .replace("#include <common>", `#include <common>
attribute float jamosGridAxis;
varying float vJamosGridAxis;
varying vec2 vJamosGridLocalXZ;
varying vec2 vJamosGridWorldXZ;`)
                .replace("#include <begin_vertex>", `#include <begin_vertex>
vJamosGridAxis = jamosGridAxis;
vJamosGridLocalXZ = transformed.xz;
vJamosGridWorldXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`);
            shader.fragmentShader = shader.fragmentShader
                .replace("#include <common>", `#include <common>
uniform vec3 jamosGridAxisColor;
uniform vec3 jamosGridLineColor;
varying float vJamosGridAxis;
varying vec2 vJamosGridLocalXZ;
varying vec2 vJamosGridWorldXZ;`)
                .replace("#include <color_fragment>", `#include <color_fragment>
float jamosAxisCoordinate = mix(
  vJamosGridWorldXZ.y,
  vJamosGridWorldXZ.x,
  step(0.5, vJamosGridAxis)
);
float jamosWorldAxis = 1.0 - step(
  ${BASE_GRID_AXIS_EPSILON.toFixed(4)},
  abs(jamosAxisCoordinate)
);
diffuseColor.rgb = mix(
  jamosGridLineColor,
  jamosGridAxisColor,
  jamosWorldAxis
);
float jamosGridDistanceSquared = dot(
  vJamosGridLocalXZ,
  vJamosGridLocalXZ
);
diffuseColor.a *= 1.0 - smoothstep(
  ${fadeStartSquared.toFixed(1)},
  ${fadeEndSquared.toFixed(1)},
  jamosGridDistanceSquared
);`);
        };
        material.customProgramCacheKey = () => "jamos-xr-endless-base-grid-v1";
        material.needsUpdate = true;
    }
}
