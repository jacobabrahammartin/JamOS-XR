// @ts-nocheck
import * as THREE from "../three.js";
import { PIECE_TYPES, XR_TETRIS_METRICS } from "../config.js";
import { WorldButton } from "../ui/WorldButton.js";
import { CanvasTextPanel } from "../ui/CanvasTextPanel.js";

const NEXT_POD_OPENING_CENTER_OFFSETS_Y = [0.423, 0.000, -0.422];
const makeCounts = () => Object.fromEntries(PIECE_TYPES.map((type) => [type, 0]));

export class GatewayEmbeddedView extends THREE.Group {
  constructor(assets) {
    super();
    this.assets = assets;
    this.name = `GatewayEmbeddedView_${assets.variant}`;
    this.matrixScratch = new THREE.Matrix4();
    this.positionScratch = new THREE.Vector3();
    this.scaleScratch = new THREE.Vector3(1, 1, 1);
    this.quaternionScratch = new THREE.Quaternion();
    this.lastRevision = -1;
    this.lastPreviewSignature = "";
    this.lastStatusSignature = "";
    this.lastState = "";
    this.ownedMaterials = new Set();
    this.verificationBeams = [];
    this.lockedCounts = makeCounts();
    this.activeCounts = makeCounts();
    this.ghostCounts = makeCounts();
    this.verifiedCounts = makeCounts();

    this.playfield = assets.playfield.clone(true);
    this.playfield.name = "GatewayEmbeddedPlayfield";
    this.add(this.playfield);
    const playfieldBounds = new THREE.Box3().setFromObject(this.playfield);

    this.holdPod = assets.holdPod.clone(true);
    this.holdPod.name = "GatewayEmbeddedHoldPod";
    this.add(this.holdPod);
    this.placePodBesidePlayfield(this.holdPod, playfieldBounds, "left", 0.08, 0.30);

    this.nextPod = assets.nextPod.clone(true);
    this.nextPod.name = "GatewayEmbeddedNextPod";
    this.add(this.nextPod);
    this.placePodBesidePlayfield(this.nextPod, playfieldBounds, "right", 0.08, 0.20);
    this.holdPod.updateMatrixWorld(true);
    this.nextPod.updateMatrixWorld(true);

    const holdBounds = new THREE.Box3().setFromObject(this.holdPod);
    const nextBounds = new THREE.Box3().setFromObject(this.nextPod);
    const holdCenter = holdBounds.getCenter(new THREE.Vector3());
    const nextCenter = nextBounds.getCenter(new THREE.Vector3());
    this.holdPreview = new THREE.Group();
    this.holdPreview.name = "GatewayEmbeddedHoldPreview";
    this.holdPreview.position.set(holdCenter.x, holdCenter.y, holdBounds.max.z + 0.035);
    this.nextPreview = new THREE.Group();
    this.nextPreview.name = "GatewayEmbeddedNextPreview";
    this.nextPreview.position.set(nextCenter.x, nextCenter.y, nextBounds.max.z + 0.035);
    this.add(this.holdPreview, this.nextPreview);
    // Preview meshes are pooled for the lifetime of the challenge. Piece locks
    // only flip visibility; no GLB subtree cloning occurs in the gameplay hot path.
    this.holdPreviewModels = {};
    this.nextPreviewModels = [ {}, {}, {} ];
    for (const type of PIECE_TYPES) {
      const holdModel = this.createCenteredPiece(type);
      holdModel.visible = false;
      this.holdPreview.add(holdModel);
      this.holdPreviewModels[type] = holdModel;
      for (let slot = 0; slot < 3; slot += 1) {
        const model = this.createCenteredPiece(type);
        model.visible = false;
        model.position.y = NEXT_POD_OPENING_CENTER_OFFSETS_Y[slot] ?? 0;
        this.nextPreview.add(model);
        this.nextPreviewModels[slot][type] = model;
      }
    }

    this.instances = this.createInstanceMeshes(assets.cubes);
    this.add(this.instances.group);

    this.pauseButton = new WorldButton("PAUSE", "THUMBSTICK CLICK", 0.48, 0.14);
    this.resumeButton = new WorldButton("RESUME", "CONTINUE GAME", 0.52, 0.16);
    this.restartButton = new WorldButton("RESTART", "HOLD TRIGGER: ACCESS", 0.54, 0.14);
    this.pauseButton.position.set(0, playfieldBounds.min.y - 0.16, 0.14);
    this.resumeButton.position.set(0.30, playfieldBounds.min.y - 0.16, 0.14);
    this.restartButton.position.set(-0.34, playfieldBounds.min.y - 0.16, 0.14);
    this.add(this.pauseButton, this.resumeButton, this.restartButton);

    this.status = new CanvasTextPanel(1.15, 0.38, 1100, 390);
    this.status.position.set(0, playfieldBounds.max.y + 0.21, 0.04);
    this.add(this.status);

    this.outcome = new CanvasTextPanel(1.28, 0.46, 1200, 500);
    this.outcome.position.set(0, 0.36, 0.30);
    this.outcome.visible = false;
    this.add(this.outcome);

    this.loadingAnchor = new THREE.Group();
    this.loadingAnchor.name = "GatewayEmbeddedLoadingAccentAnchor";
    this.loadingAnchor.position.set(0, playfieldBounds.max.y + 0.47, -0.025);
    this.add(this.loadingAnchor);

    this.setInteractionMode("playing");
  }

  createInstanceMeshes(cubes) {
    const group = new THREE.Group();
    group.name = `GatewayEmbeddedCellInstances_${this.assets.family}`;
    const locked = {};
    const active = {};
    const ghost = {};
    const verified = {};
    for (const type of PIECE_TYPES) {
      const source = cubes[type];
      const lockedMesh = new THREE.InstancedMesh(source.geometry, source.material, 200);
      lockedMesh.name = `GatewayLocked_${type}`;
      lockedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      lockedMesh.count = 0;
      lockedMesh.frustumCulled = false;
      group.add(lockedMesh);
      locked[type] = lockedMesh;

      const activeMaterial = source.material.clone();
      this.ownedMaterials.add(activeMaterial);
      const activeMesh = new THREE.InstancedMesh(source.geometry, activeMaterial, 4);
      activeMesh.name = `GatewayActive_${type}`;
      activeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      activeMesh.count = 0;
      activeMesh.frustumCulled = false;
      group.add(activeMesh);
      active[type] = activeMesh;

      const ghostMaterial = source.material.clone();
      ghostMaterial.transparent = true;
      ghostMaterial.opacity = 0.20;
      ghostMaterial.depthWrite = false;
      this.ownedMaterials.add(ghostMaterial);
      const ghostMesh = new THREE.InstancedMesh(source.geometry, ghostMaterial, 4);
      ghostMesh.name = `GatewayGhost_${type}`;
      ghostMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      ghostMesh.count = 0;
      ghostMesh.frustumCulled = false;
      group.add(ghostMesh);
      ghost[type] = ghostMesh;

      const verifiedMaterial = new THREE.MeshBasicMaterial({
        color: 0xeaffff,
        transparent: true,
        opacity: 0.30,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
      });
      this.ownedMaterials.add(verifiedMaterial);
      const verifiedMesh = new THREE.InstancedMesh(source.geometry, verifiedMaterial, 200);
      verifiedMesh.name = `GatewayVerified_${type}`;
      verifiedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      verifiedMesh.count = 0;
      verifiedMesh.frustumCulled = false;
      group.add(verifiedMesh);
      verified[type] = verifiedMesh;
    }
    return { group, locked, active, ghost, verified };
  }

  updateFromCore(core) {
    if (core.revision !== this.lastRevision) {
      this.lastRevision = core.revision;
      this.rebuildInstances(core);
    }
    const previewSignature = `${core.held ?? "-"}:${core.next.join("")}`;
    if (previewSignature !== this.lastPreviewSignature) {
      this.lastPreviewSignature = previewSignature;
      this.rebuildPreviews(core.held, core.next);
    }
    if (core.state !== this.lastState) {
      this.lastState = core.state;
      this.setInteractionMode(core.state);
    }
    const second = Math.floor(core.elapsedSeconds);
    const signature = `${core.state}:${core.variant}:${core.score}:${core.lines}:${core.level}:${core.filledCells}:${core.holeCount}:${core.verifiedRowCount}:${second}`;
    if (signature !== this.lastStatusSignature) {
      this.lastStatusSignature = signature;
      const minutes = Math.floor(second / 60).toString().padStart(2, "0");
      const seconds = (second % 60).toString().padStart(2, "0");
      if (core.variant === "xetris") {
        this.status.draw([
          "XR XETRIS — CONSTRUCTION",
          `STATE ${core.state.toUpperCase()}    SCORE ${core.score}`,
          `GRID ${core.filledCells} / 200    VERIFIED ${core.verifiedRowCount} / 20`,
          `HOLES ${core.holeCount} / 5    TIME ${minutes}:${seconds}`,
        ], core.holeCount >= 5 ? "#ff6a6a" : "#8cffd8");
      } else {
        this.status.draw([
          "XR TETRIS — STRICT",
          `STATE ${core.state.toUpperCase()}    SCORE ${core.score}`,
          `LINES ${core.lines} / ${core.targetLines ?? 10}    LEVEL ${core.level}`,
          `TIME ${minutes}:${seconds}`,
        ], "#ff5ee7");
      }
    }
  }

  rebuildInstances(core) {
    const lockedCounts = this.lockedCounts;
    const activeCounts = this.activeCounts;
    const ghostCounts = this.ghostCounts;
    const verifiedCounts = this.verifiedCounts;
    for (const type of PIECE_TYPES) { lockedCounts[type] = 0; activeCounts[type] = 0; ghostCounts[type] = 0; verifiedCounts[type] = 0; }
    for (let row = 0; row < core.rows; row += 1) {
      const boardRow = core.board[row];
      for (let column = 0; column < core.columns; column += 1) {
        const type = boardRow?.[column];
        if (!type) continue;
        this.writeCell(this.instances.locked[type], lockedCounts, type, column, row, XR_TETRIS_METRICS.blockCenterZ, 1);
        if (core.isCellVerified(row, column))
          this.writeCell(this.instances.verified[type], verifiedCounts, type, column, row, XR_TETRIS_METRICS.blockCenterZ + 0.002, 1.035);
      }
    }
    for (const cell of core.getGhostCells()) {
      if (cell.y < 0) continue;
      this.writeCell(this.instances.ghost[cell.type], ghostCounts, cell.type, cell.x, cell.y, XR_TETRIS_METRICS.blockCenterZ - 0.004, 0.84);
    }
    for (const cell of core.getActiveCells()) {
      if (cell.y < 0) continue;
      this.writeCell(this.instances.active[cell.type], activeCounts, cell.type, cell.x, cell.y, XR_TETRIS_METRICS.blockCenterZ + 0.005, 1);
    }
    for (const type of PIECE_TYPES) {
      for (const [map, counts] of [[this.instances.locked, lockedCounts], [this.instances.active, activeCounts], [this.instances.ghost, ghostCounts], [this.instances.verified, verifiedCounts]]) {
        map[type].count = counts[type];
        map[type].instanceMatrix.needsUpdate = true;
      }
    }
  }

  writeCell(mesh, counts, type, column, row, z, scale) {
    const index = counts[type];
    this.positionScratch.set(
      XR_TETRIS_METRICS.gridLeft + XR_TETRIS_METRICS.cellPitch * (column + 0.5),
      XR_TETRIS_METRICS.gridTop - XR_TETRIS_METRICS.cellPitch * (row + 0.5),
      z,
    );
    this.scaleScratch.setScalar(scale);
    this.matrixScratch.compose(this.positionScratch, this.quaternionScratch, this.scaleScratch);
    mesh.setMatrixAt(index, this.matrixScratch);
    counts[type] = index + 1;
  }

  rebuildPreviews(held, next) {
    for (const type of PIECE_TYPES) {
      this.holdPreviewModels[type].visible = held === type;
      for (let slot = 0; slot < 3; slot += 1) this.nextPreviewModels[slot][type].visible = next[slot] === type;
    }
  }

  createCenteredPiece(type) {
    const wrapper = new THREE.Group();
    const piece = this.assets.pieces[type].clone(true);
    piece.updateMatrixWorld(true);
    const center = new THREE.Box3().setFromObject(piece).getCenter(new THREE.Vector3());
    piece.position.sub(center);
    wrapper.add(piece);
    return wrapper;
  }

  setInteractionMode(state) {
    const playing = state === "playing";
    const paused = state === "paused";
    this.pauseButton.visible = playing;
    this.pauseButton.setEnabled(playing);
    this.resumeButton.visible = paused;
    this.resumeButton.setEnabled(paused);
    this.restartButton.visible = paused;
    this.restartButton.setEnabled(paused);
  }

  showOutcome(success, variant, outcome) {
    this.outcome.visible = true;
    this.outcome.draw([
      success ? "ACCESS GRANTED" : "CHALLENGE FAILED",
      `${String(variant).toUpperCase()} — ${String(outcome).replaceAll("-", " ").toUpperCase()}`,
      success ? "XR DEVELOPER MODE UNLOCKED" : "XR DEVELOPER MODE REMAINS LOCKED",
      "RETURNING TO JAM OS",
    ], success ? "#70ffb0" : "#ff668c");
  }

  updateAnimation(elapsedSeconds, deltaSeconds = 1 / 72) {
    if (this.pauseButton.visible) this.pauseButton.update(elapsedSeconds);
    if (this.resumeButton.visible) this.resumeButton.update(elapsedSeconds);
    if (this.restartButton.visible) this.restartButton.update(elapsedSeconds);
    for (let i = this.verificationBeams.length - 1; i >= 0; i -= 1) {
      const beam = this.verificationBeams[i];
      beam.elapsed += Math.max(0, Number(deltaSeconds) || 0);
      beam.mesh.material.opacity = Math.max(0, 0.72 * (1 - beam.elapsed / 0.7));
      beam.mesh.scale.x = THREE.MathUtils.lerp(0.25, 1, Math.min(1, beam.elapsed / 0.20));
      if (beam.elapsed >= 0.7) {
        beam.mesh.parent?.remove(beam.mesh);
        beam.mesh.geometry.dispose();
        beam.mesh.material.dispose();
        this.verificationBeams.splice(i, 1);
      }
    }
  }

  handlePresentationEvents(events) {
    for (const event of events ?? []) {
      if (event?.type === "ROW_VERIFIED" && Number.isFinite(event.row)) this.createVerificationBeam(event.row);
    }
  }

  createVerificationBeam(row) {
    const material = new THREE.MeshBasicMaterial({ color: 0x8cffff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.085, 0.008), material);
    mesh.name = `GatewayXetrisVerificationBeam_Row${row}`;
    mesh.position.set(0, XR_TETRIS_METRICS.gridTop - XR_TETRIS_METRICS.cellPitch * (row + 0.5), XR_TETRIS_METRICS.blockCenterZ + 0.06);
    mesh.scale.x = 0.25;
    this.add(mesh);
    this.verificationBeams.push({ mesh, elapsed: 0 });
  }

  placePodBesidePlayfield(pod, playfieldBounds, side, gap, topInset) {
    pod.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(pod);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const desiredCenterX = side === "left" ? playfieldBounds.min.x - gap - size.x / 2 : playfieldBounds.max.x + gap + size.x / 2;
    const desiredTopY = playfieldBounds.max.y - topInset;
    pod.position.x += desiredCenterX - center.x;
    pod.position.y += desiredTopY - bounds.max.y;
    pod.updateMatrixWorld(true);
  }

  dispose() {
    for (const beam of this.verificationBeams) {
      try { beam.mesh.parent?.remove(beam.mesh); beam.mesh.geometry.dispose(); beam.mesh.material.dispose(); } catch {}
    }
    this.verificationBeams.length = 0;
    try { this.pauseButton.dispose(); } catch {}
    try { this.resumeButton.dispose(); } catch {}
    try { this.restartButton.dispose(); } catch {}
    try { this.status.dispose(); } catch {}
    try { this.outcome.dispose(); } catch {}
    for (const material of this.ownedMaterials) { try { material.dispose(); } catch {} }
    this.ownedMaterials.clear();
    this.clear();
    this.parent?.remove(this);
  }
}
