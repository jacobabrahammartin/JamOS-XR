// @ts-nocheck
import * as THREE from "../three.js";
import { PIECE_TYPES, XR_TETRIS_METRICS } from "../config.js";

const emptyMap = () => Object.fromEntries(PIECE_TYPES.map((type) => [type, null]));
const UPLOAD_BASE = new THREE.Color(0x86ffad);
const UPLOAD_TARGET = new THREE.Color(0xeaffff);
const BREACH_BASE = new THREE.Color(0xffffff);
const BREACH_TARGET = new THREE.Color(0xffad55);
const FAILURE_BASE = new THREE.Color(0xff466a);
const FAILURE_TARGET = new THREE.Color(0x5a0716);

/** Selected-family-only version of Gateway's authored final-board cinematic. */
export class GatewayEmbeddedOutcomeCinematic {
  constructor(assets) {
    this.root = new THREE.Group();
    this.root.name = `GatewayEmbeddedOutcomeCinematic_${assets.family}`;
    this.root.visible = false;
    this.root.userData.nonInteractive = true;
    this.meshes = emptyMap();
    this.materials = emptyMap();
    this.cells = [];
    this.counts = Object.fromEntries(PIECE_TYPES.map((type) => [type, 0]));
    this.matrix = new THREE.Matrix4();
    this.position = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.euler = new THREE.Euler();
    this.colorHelper = new THREE.Color();
    this.elapsed = 0;
    this.duration = 2.1;
    this.active = false;
    this.mode = "tetris-upload";
    for (const type of PIECE_TYPES) {
      const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false });
      const mesh = new THREE.InstancedMesh(assets.cubes[type].geometry, material, 200);
      mesh.name = `GatewayOutcomeCell_${assets.family}_${type}`;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.renderOrder = 100;
      mesh.userData.nonInteractive = true;
      this.root.add(mesh);
      this.meshes[type] = mesh;
      this.materials[type] = material;
    }
  }
  begin(mode, board) {
    this.mode = mode;
    this.elapsed = 0;
    this.duration = mode === "failure-collapse" ? 2.75 : mode === "xetris-breach" ? 2.25 : 2.1;
    this.active = true;
    this.root.visible = true;
    this.cells.length = 0;
    for (let row = 0; row < board.length; row += 1) {
      const boardRow = board[row];
      for (let column = 0; column < boardRow.length; column += 1) {
        const type = boardRow[column];
        if (!type) continue;
        const hash = ((row + 1) * 73856093 ^ (column + 1) * 19349663 ^ type.charCodeAt(0) * 83492791) >>> 0;
        this.cells.push({
          type,
          x: XR_TETRIS_METRICS.gridLeft + XR_TETRIS_METRICS.cellPitch * (column + 0.5),
          y: XR_TETRIS_METRICS.gridTop - XR_TETRIS_METRICS.cellPitch * (row + 0.5),
          z: XR_TETRIS_METRICS.blockCenterZ + 0.008,
          seed: (hash % 1000) / 1000,
          lateral: (((hash >>> 10) % 2000) / 1000 - 1),
          spin: (((hash >>> 20) % 2000) / 1000 - 1),
        });
      }
    }
    this.updateInstances();
    return this.duration;
  }
  update(deltaSeconds) {
    if (!this.active) return true;
    this.elapsed += Math.max(0, Math.min(0.05, deltaSeconds));
    this.updateInstances();
    if (this.elapsed < this.duration) return false;
    this.active = false;
    this.root.visible = false;
    this.clearCounts();
    return true;
  }
  updateInstances() {
    for (const type of PIECE_TYPES) this.counts[type] = 0;
    const p = Math.min(1, this.elapsed / Math.max(this.duration, 0.001));
    const charge = Math.min(1, this.elapsed / 0.28);
    const motion = THREE.MathUtils.smoothstep(Math.max(0, (this.elapsed - 0.22) / Math.max(0.01, this.duration - 0.22)), 0, 1);
    const fade = 1 - THREE.MathUtils.smoothstep(p, 0.72, 1);
    for (const cell of this.cells) {
      let x = cell.x, y = cell.y, z = cell.z;
      let s = 1 + Math.sin((charge + cell.seed) * Math.PI * 3) * 0.035 * (1 - motion);
      let rx = 0, ry = 0, rz = 0;
      if (this.mode === "tetris-upload") {
        const m = Math.min(1, Math.max(0, motion - cell.seed * 0.14) / 0.86);
        x = cell.x * (1 - m * 0.42) + Math.sin(cell.seed * 19 + this.elapsed * 4) * 0.025 * m;
        y = cell.y + m * (1.55 + cell.seed * 0.55); z = cell.z - m * 0.12;
        ry = m * (1.8 + cell.spin * 2.2); rz = m * cell.lateral * 0.9; s *= 1 - m * 0.18;
      } else if (this.mode === "xetris-breach") {
        const radialX = cell.x / 0.5, radialY = cell.y / 1.0;
        const length = Math.max(0.25, Math.sqrt(radialX * radialX + radialY * radialY));
        const m = Math.min(1, Math.max(0, (motion - cell.seed * 0.08) / 0.92));
        x = cell.x + radialX / length * m * (0.62 + cell.seed * 0.38);
        y = cell.y + radialY / length * m * (0.54 + cell.seed * 0.32);
        z = cell.z + m * (0.30 + cell.seed * 0.28);
        rx = m * cell.spin * 3.1; ry = m * (1.2 + cell.lateral * 2.5); rz = m * cell.lateral * 2.8; s *= 1 + Math.sin(m * Math.PI) * 0.10;
      } else {
        const m = Math.min(1, Math.max(0, (motion - cell.seed * 0.10) / 0.90));
        x = cell.x + cell.lateral * 0.22 * m; y = cell.y - (0.30 + cell.seed * 0.35) * m - 1.65 * m * m; z = cell.z - cell.seed * 0.12 * m;
        rx = m * cell.spin * 3.5; ry = m * cell.lateral * 2.4; rz = m * (cell.spin + cell.lateral) * 2.6;
      }
      this.position.set(x, y, z); this.euler.set(rx, ry, rz); this.quaternion.setFromEuler(this.euler); this.scale.setScalar(Math.max(0.02, s));
      this.matrix.compose(this.position, this.quaternion, this.scale);
      const mesh = this.meshes[cell.type]; const index = this.counts[cell.type]; mesh.setMatrixAt(index, this.matrix); this.counts[cell.type] = index + 1;
    }
    for (const type of PIECE_TYPES) {
      const mesh = this.meshes[type]; mesh.count = this.counts[type]; mesh.instanceMatrix.needsUpdate = true;
      const material = this.materials[type]; material.opacity = Math.max(0, fade * (0.70 + charge * 0.30));
      if (this.mode === "tetris-upload") material.color.copy(this.colorHelper.copy(UPLOAD_BASE).lerp(UPLOAD_TARGET, Math.max(0, 0.28 - p) * 2.8));
      else if (this.mode === "xetris-breach") material.color.copy(this.colorHelper.copy(BREACH_BASE).lerp(BREACH_TARGET, Math.max(0, p - 0.30) * 0.62));
      else material.color.copy(this.colorHelper.copy(FAILURE_BASE).lerp(FAILURE_TARGET, p * 0.55));
    }
  }
  clearCounts() { for (const type of PIECE_TYPES) { this.meshes[type].count = 0; this.meshes[type].instanceMatrix.needsUpdate = true; } }
  dispose() { for (const type of PIECE_TYPES) this.materials[type]?.dispose?.(); this.root.parent?.remove(this.root); this.root.clear(); }
}
