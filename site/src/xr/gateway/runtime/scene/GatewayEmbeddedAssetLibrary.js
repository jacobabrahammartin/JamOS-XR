// @ts-nocheck
import * as THREE from "../three.js";
import { GLBLoaderLite } from "./GLBLoaderLite.js";
import { PIECE_TYPES, VARIANT_CONFIG, XR_TETRIS_METRICS } from "../config.js";

const asset = (path) => new URL(`../../runtime-assets/models-r16-interaction/${path}`, import.meta.url).href;

const COMMON = Object.freeze({
  playfield: asset("playfield.glb"),
  holdPod: asset("hold-pod.glb"),
  nextPod: asset("next-pod.glb"),
});

// PASS69.401: the normalization JSON was never consumed by the embedded view, yet
// it remained a runtime network/JSON parse dependency. Quest reported a SyntaxError
// before gameplay assembly commit, which is consistent with a JSON endpoint receiving
// an HTML/error body. The authoritative dimensions already live in config.js, so the
// embedded runtime now uses that in-memory contract and removes the redundant fetch.
const NORMALIZATION_CONTRACT = Object.freeze({
  cellPitchMeters: XR_TETRIS_METRICS.cellPitch,
  blockSizeMeters: XR_TETRIS_METRICS.blockSize,
  visibleGapMeters: XR_TETRIS_METRICS.blockGap,
  gridColumns: XR_TETRIS_METRICS.columns,
  gridRows: XR_TETRIS_METRICS.rows,
  gridWidthMeters: XR_TETRIS_METRICS.columns * XR_TETRIS_METRICS.cellPitch,
  gridHeightMeters: XR_TETRIS_METRICS.rows * XR_TETRIS_METRICS.cellPitch,
});

const familyUrls = (family) => Object.freeze({
  cubes: Object.freeze(Object.fromEntries(PIECE_TYPES.map((type) => [type, asset(`${family}/cubes/${type}.glb`)]))),
  pieces: Object.freeze(Object.fromEntries(PIECE_TYPES.map((type) => [type, asset(`${family}/pieces/${type}.glb`)]))),
});

const FAMILY_URLS = Object.freeze({ inverted: familyUrls("inverted"), regular: familyUrls("regular") });

function emptyPieceRecord() { return {}; }

export class GatewayEmbeddedAssetLibrary {
  constructor(variant) {
    if (variant !== "tetris" && variant !== "xetris") throw new Error(`Unsupported embedded Gateway variant: ${variant}`);
    this.variant = variant;
    this.family = VARIANT_CONFIG[variant].visualFamily;
    this.loader = new GLBLoaderLite();
  }

  async load(onProgress = () => undefined, onStage = () => undefined) {
    let playfield = null;
    let holdPod = null;
    let nextPod = null;
    const cubes = emptyPieceRecord();
    const pieces = emptyPieceRecord();
    const entries = [
      { stage: "playfield-glb", label: "holographic playfield", url: COMMON.playfield, assign: (scene) => { playfield = scene; } },
      { stage: "hold-pod-glb", label: "hold pod", url: COMMON.holdPod, assign: (scene) => { holdPod = scene; } },
      { stage: "next-pod-glb", label: "next-piece pod", url: COMMON.nextPod, assign: (scene) => { nextPod = scene; } },
      ...PIECE_TYPES.flatMap((type) => [
        { stage: "selected-cube-glb", label: `${this.family} cube ${type}`, url: FAMILY_URLS[this.family].cubes[type], assign: (scene) => { cubes[type] = this.extractCubeSource(scene, `${this.family}/${type}`); } },
        { stage: "selected-piece-glb", label: `${this.family} tetromino ${type}`, url: FAMILY_URLS[this.family].pieces[type], assign: (scene) => { pieces[type] = scene; } },
      ]),
    ];

    let cursor = 0;
    let loaded = 0;
    const concurrency = 4;
    const worker = async () => {
      while (cursor < entries.length) {
        const entry = entries[cursor++];
        if (!entry) return;
        onStage(entry.stage, { asset: entry.label, url: entry.url, phase: "load-start", loaded, total: entries.length });
        try {
          const gltf = await this.loader.loadAsync(entry.url);
          onStage(entry.stage, { asset: entry.label, url: entry.url, phase: "load-complete", loaded, total: entries.length });
          gltf.scene.updateMatrixWorld(true);
          entry.assign(gltf.scene);
          loaded += 1;
          onProgress(loaded, entries.length, entry.label);
          onStage(entry.stage, { asset: entry.label, url: entry.url, phase: "committed", loaded, total: entries.length });
        } catch (error) {
          throw this.annotatePreparationError(error, entry.stage, entry.label, entry.url);
        }
      }
    };
    try {
      // allSettled is intentional: if one parallel worker fails, let already-issued
      // fetch/decode work settle before transaction rollback so no late completion
      // can repopulate a disposed texture cache behind the diagnostic screen.
      const workerResults = await Promise.allSettled(Array.from({ length: concurrency }, () => worker()));
      const failedWorker = workerResults.find((result) => result.status === "rejected");
      if (failedWorker) throw failedWorker.reason;

      onStage("normalization-contract", { asset: "embedded normalization contract", phase: "committed", source: "runtime-config" });
      const manifest = NORMALIZATION_CONTRACT;
      if (!playfield || !holdPod || !nextPod) throw this.annotatePreparationError(new Error("Critical embedded Gateway assets did not load"), "critical-assets-validation", "playfield/hold/next", "embedded-assets");
      this.validatePlayfield(playfield);
      this.validateCubes(cubes);
      this.validatePieces(pieces);
      return Object.freeze({
        variant: this.variant,
        family: this.family,
        playfield,
        holdPod,
        nextPod,
        cubes,
        pieces,
        manifest,
        loadedGlbCount: entries.length,
      });
    } catch (error) {
      disposeEmbeddedGatewayAssets({ playfield, holdPod, nextPod, cubes, pieces });
      throw error;
    }
  }

  annotatePreparationError(error, stage, asset, url) {
    const prepared = error instanceof Error ? error : new Error(String(error));
    if (!prepared.gatewayPrepStage) prepared.gatewayPrepStage = stage;
    if (!prepared.gatewayPrepAsset) prepared.gatewayPrepAsset = asset;
    if (!prepared.gatewayPrepUrl) prepared.gatewayPrepUrl = url;
    prepared.gatewayPrepVariant = this.variant;
    return prepared;
  }

  extractCubeSource(scene, label) {
    scene.updateMatrixWorld(true);
    let sourceMesh = null;
    scene.traverse((object) => { if (!sourceMesh && object?.isMesh) sourceMesh = object; });
    if (!sourceMesh) throw new Error(`No mesh found in cube asset ${label}`);
    const geometry = sourceMesh.geometry.clone();
    geometry.applyMatrix4(sourceMesh.matrixWorld);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const sourceMaterial = Array.isArray(sourceMesh.material) ? sourceMesh.material[0] : sourceMesh.material;
    if (!sourceMaterial) throw new Error(`No material found in cube asset ${label}`);
    const textureOrNull = (value) => value?.isTexture === true ? value : null;
    // Live Texture objects must never travel through Material.userData because
    // Three Material.clone() serializes userData. Keep authored texture roles on
    // non-userData compatibility slots and capture them before cloning.
    const authoredBaseMap = textureOrNull(sourceMaterial.__gatewayAuthoredBaseMap) ?? textureOrNull(sourceMaterial.map);
    const authoredEmissiveMap = textureOrNull(sourceMaterial.__gatewayAuthoredEmissiveMap) ?? textureOrNull(sourceMaterial.emissiveMap);
    const authoredGlowMask = textureOrNull(sourceMaterial.__gatewayAuthoredGlowMask) ?? authoredEmissiveMap ?? authoredBaseMap;
    const material = sourceMaterial.clone();
    return { geometry, material, authoredBaseMap, authoredEmissiveMap, authoredGlowMask };
  }

  validatePlayfield(playfield) {
    const size = new THREE.Box3().setFromObject(playfield).getSize(new THREE.Vector3());
    if (size.x < 1 || size.y < 2) throw new Error(`Playfield violates 1m × 2m contract: ${size.x.toFixed(3)} × ${size.y.toFixed(3)}`);
  }

  validateCubes(cubes) {
    for (const type of PIECE_TYPES) {
      const source = cubes[type];
      if (!source) throw new Error(`Missing ${this.family} cube ${type}`);
      source.geometry.computeBoundingBox();
      const size = source.geometry.boundingBox?.getSize(new THREE.Vector3());
      if (!size) throw new Error(`Missing bounds for ${this.family} cube ${type}`);
    }
  }

  validatePieces(pieces) {
    for (const type of PIECE_TYPES) {
      const piece = pieces[type];
      if (!piece) throw new Error(`Missing ${this.family} tetromino ${type}`);
      let meshCount = 0;
      piece.traverse((object) => { if (object?.isMesh) meshCount += 1; });
      if (meshCount < 1) throw new Error(`${this.family} tetromino ${type} contains no mesh`);
    }
  }
}

export function disposeEmbeddedGatewayAssets(assets) {
  if (!assets) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const collect = (root) => root?.traverse?.((object) => {
    if (object.geometry) geometries.add(object.geometry);
    const values = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    values.forEach((material) => material && materials.add(material));
  });
  collect(assets.playfield);
  collect(assets.holdPod);
  collect(assets.nextPod);
  for (const type of PIECE_TYPES) {
    collect(assets.pieces?.[type]);
    const source = assets.cubes?.[type];
    if (!source) continue;
    if (source.geometry) geometries.add(source.geometry);
    if (source.material) materials.add(source.material);
    if (source.authoredBaseMap) textures.add(source.authoredBaseMap);
    if (source.authoredEmissiveMap) textures.add(source.authoredEmissiveMap);
    if (source.authoredGlowMask) textures.add(source.authoredGlowMask);
  }
  for (const material of materials) {
    for (const key of ["map", "emissiveMap", "alphaMap", "normalMap", "roughnessMap", "metalnessMap"]) {
      const texture = material?.[key];
      if (texture?.isTexture) textures.add(texture);
    }
  }
  geometries.forEach((geometry) => { try { geometry.dispose?.(); } catch {} });
  materials.forEach((material) => { try { material.dispose?.(); } catch {} });
  textures.forEach((texture) => { try { texture.dispose?.(); } catch {} });
  try { GLBLoaderLite.disposeTextureCache?.(); } catch {}
}
