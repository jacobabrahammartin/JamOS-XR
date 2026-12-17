// @ts-nocheck
import * as THREE from "three";

const GATEWAY = Object.freeze({
  sky: new THREE.Color(0x13002e),
  skyOpacity: 0.80,
  gridAxis: new THREE.Color(0x00eaff),
  gridLine: new THREE.Color(0x5b1fa3),
  gridOpacity: 0.62,
  stars: new THREE.Color(0xf0b0ff),
  starsOpacity: 0.82,
  nativeA: new THREE.Color(0x00eaff),
  nativeB: new THREE.Color(0xc13cff),
});

export class GatewaySkyboxEnvironmentTransition {
  constructor(options) {
    this.background = options.background ?? null;
    this.nativeVisuals = options.nativeVisuals ?? null;
    this.scene = options.scene ?? null;
    this.captured = this.capture();
    this.colorScratch = new THREE.Color();
  }

  capture() {
    const background = this.background;
    const native = this.nativeVisuals;
    return {
      backgroundRootVisible: background?.root?.visible !== false,
      skyColor: background?.sky?.material?.color?.clone?.() ?? new THREE.Color(0x061c38),
      skyOpacity: Number(background?.sky?.material?.opacity ?? 0.62),
      gridAxis: background?.gridAxisColor?.clone?.() ?? new THREE.Color(0x5be7ff),
      gridLine: background?.gridLineColor?.clone?.() ?? new THREE.Color(0x1c557d),
      gridOpacity: Number(background?.grid?.material?.opacity ?? 0.55),
      starColor: background?.stars?.material?.color?.clone?.() ?? new THREE.Color(0xa7edff),
      starOpacity: Number(background?.stars?.material?.opacity ?? 0.68),
      nativePresent: !!native,
      nativeRootVisible: native?.root?.visible === true,
      nativeEnabled: native?.enabled === true,
      nativeTargetOpacity: Number(native?.targetOpacity ?? 0),
      nativeOpacity: Number(native?.uOpacity?.value ?? 0),
      nativeColorA: native?.uColorA?.value?.clone?.() ?? new THREE.Color(0x4fd6ff),
      nativeColorB: native?.uColorB?.value?.clone?.() ?? new THREE.Color(0x9b6bff),
      sceneBackground: this.scene?.background?.isColor ? this.scene.background.clone() : null,
    };
  }

  apply(t) {
    const x = THREE.MathUtils.clamp(t, 0, 1);
    const background = this.background;
    if (background) {
      background.root.visible = true;
      background.sky.material.color.lerpColors(this.captured.skyColor, GATEWAY.sky, x);
      background.sky.material.opacity = THREE.MathUtils.lerp(this.captured.skyOpacity, GATEWAY.skyOpacity, x);
      background.gridAxisColor.lerpColors(this.captured.gridAxis, GATEWAY.gridAxis, x);
      background.gridLineColor.lerpColors(this.captured.gridLine, GATEWAY.gridLine, x);
      background.grid.material.opacity = THREE.MathUtils.lerp(this.captured.gridOpacity, GATEWAY.gridOpacity, x);
      background.stars.material.color.lerpColors(this.captured.starColor, GATEWAY.stars, x);
      background.stars.material.opacity = THREE.MathUtils.lerp(this.captured.starOpacity, GATEWAY.starsOpacity, x);
    }
    const native = this.nativeVisuals;
    if (native) {
      native.uColorA.value.lerpColors(this.captured.nativeColorA, GATEWAY.nativeA, x);
      native.uColorB.value.lerpColors(this.captured.nativeColorB, GATEWAY.nativeB, x);
      const gatewayOpacity = native.getModeOpacity?.() ?? 0.92;
      native.uOpacity.value = THREE.MathUtils.lerp(this.captured.nativeOpacity, gatewayOpacity, x);
      native.targetOpacity = native.uOpacity.value;
      native.enabled = true;
      native.root.visible = native.uOpacity.value > 0.004;
    }
    if (this.captured.sceneBackground && this.scene?.background?.isColor) {
      this.scene.background.lerpColors(this.captured.sceneBackground, GATEWAY.sky, x * 0.72);
    }
  }

  updateNative(dt) {
    this.nativeVisuals?.update?.(dt);
  }

  restore() {
    const c = this.captured;
    const background = this.background;
    if (background) {
      background.root.visible = c.backgroundRootVisible;
      background.sky.material.color.copy(c.skyColor);
      background.sky.material.opacity = c.skyOpacity;
      background.gridAxisColor.copy(c.gridAxis);
      background.gridLineColor.copy(c.gridLine);
      background.grid.material.opacity = c.gridOpacity;
      background.stars.material.color.copy(c.starColor);
      background.stars.material.opacity = c.starOpacity;
    }
    const native = this.nativeVisuals;
    if (native && c.nativePresent) {
      native.uColorA.value.copy(c.nativeColorA);
      native.uColorB.value.copy(c.nativeColorB);
      native.uOpacity.value = c.nativeOpacity;
      native.targetOpacity = c.nativeTargetOpacity;
      native.enabled = c.nativeEnabled;
      native.root.visible = c.nativeRootVisible;
    }
    if (c.sceneBackground && this.scene?.background?.isColor) this.scene.background.copy(c.sceneBackground);
  }

  getDiagnostics() {
    return {
      usingActualXRBackground: !!this.background,
      usingExistingXRNativeSceneVisuals: !!this.nativeVisuals,
      giantPlaneEnvironmentPresent: false,
      skyboxCapturedForRestore: !!this.captured,
    };
  }
}
