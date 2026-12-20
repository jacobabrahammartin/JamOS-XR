import * as THREE from 'three';
import { RoundedVideoMaterial } from '../../RoundedVideoMaterial.js';
import { createGlassFragment } from './JamOSGlass.js?v=video-glass-15';

// #region Modal-only shader variant
// One existing video mesh, one shared texture; ordinary rail and spatial media
// still construct the unmodified RoundedVideoMaterial.
export class JamOSGlassVideoMaterial extends RoundedVideoMaterial {
    constructor(texture, radius, blur, profile = 'compact') {
        super(texture, radius, blur);
        this.uniforms.jamosGlassAmount = { value: 0 };
        this.uniforms.jamosGlassRect = { value: new THREE.Vector4(0, 0, 0, 0) };
        this.uniforms.jamosGlassRadius = { value: 0 };
        this.fragmentShader = createGlassFragment(this.fragmentShader, profile);
    }
    setGlassAmount(amount) {
        this.uniforms.jamosGlassAmount.value = amount;
    }
    setGlassDock(bounds) {
        this.uniforms.jamosGlassRect.value.set(bounds.x, bounds.y, bounds.width, bounds.height);
        this.uniforms.jamosGlassRadius.value = bounds.radius;
    }
}
// #endregion
