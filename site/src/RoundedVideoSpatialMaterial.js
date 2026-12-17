import * as THREE from "three";
import { RoundedVideoMaterial } from "./RoundedVideoMaterial.js";
const DEFAULT_OPTIONS = {
    radius: 0.1,
    blur: 0,
    opacity: 1,
    side: THREE.DoubleSide,
    renderOrder: 720,
    depthWrite: false,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    premultipliedAlpha: false,
    toneMapped: false,
};
export class RoundedVideoSpatialMaterial extends RoundedVideoMaterial {
    spatialOptions;
    constructor(texture, options = {}) {
        const merged = { ...DEFAULT_OPTIONS, ...options };
        super(texture, merged.radius, merged.blur);
        this.spatialOptions = merged;
        this.transparent = true;
        this.side = merged.side;
        this.depthWrite = merged.depthWrite;
        this.depthTest = merged.depthTest;
        this.polygonOffset = merged.polygonOffset;
        this.polygonOffsetFactor = merged.polygonOffsetFactor;
        this.polygonOffsetUnits = merged.polygonOffsetUnits;
        this.premultipliedAlpha = merged.premultipliedAlpha;
        this.toneMapped = merged.toneMapped;
        this.setOpacity(merged.opacity);
        this.needsUpdate = true;
    }
    applyToMesh(mesh, renderOrder = this.spatialOptions.renderOrder) {
        mesh.material = this;
        mesh.renderOrder = renderOrder;
        mesh.frustumCulled = false;
        return this;
    }
    setSpatialOpacity(value) {
        this.setOpacity(value);
        return this;
    }
    setSpatialBlur(value) {
        this.setBlur(value);
        return this;
    }
    setSpatialRadius(value) {
        this.setRadius(value);
        return this;
    }
    setSpatialPanelSizing(worldWidth, worldHeight, cornerRadiusWorld) {
        const normalizedRadius = worldHeight > 0 ? THREE.MathUtils.clamp(cornerRadiusWorld / Math.max(worldHeight, 0.0001), 0, 0.5) : this.uniforms.radius.value;
        this.setRadius(normalizedRadius);
        const image = this.uniforms.map.value?.image;
        const texWidth = image?.videoWidth ?? image?.width ?? 1024;
        const texHeight = image?.videoHeight ?? image?.height ?? 1024;
        const textureAspect = texHeight > 0 ? texWidth / texHeight : 1;
        const panelAspect = worldHeight > 0 ? worldWidth / worldHeight : textureAspect;
        this.uniforms.aspect.value = panelAspect > 0 ? panelAspect : textureAspect;
        this.needsUpdate = true;
        return this;
    }
    clone() {
        const cloned = new RoundedVideoSpatialMaterial(this.uniforms.map.value, {
            radius: this.uniforms.radius.value,
            blur: this.uniforms.blur.value,
            opacity: this.uniforms.opacity.value,
            side: this.side,
            renderOrder: this.spatialOptions.renderOrder,
            depthWrite: this.depthWrite,
            depthTest: this.depthTest,
            polygonOffset: this.polygonOffset,
            polygonOffsetFactor: this.polygonOffsetFactor,
            polygonOffsetUnits: this.polygonOffsetUnits,
            premultipliedAlpha: this.premultipliedAlpha,
            toneMapped: this.toneMapped,
        });
        return cloned;
    }
}
