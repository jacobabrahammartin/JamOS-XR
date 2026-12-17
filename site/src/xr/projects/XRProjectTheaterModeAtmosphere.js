import * as THREE from 'three';
const EPSILON = 0.000001;
/**
 * Finite Projects-video-to-spatial-atmosphere bridge.
 *
 * The previous implementation wrote renderer exposure and a partial baked-UI
 * luminance family. Those two global/partial controls could be overwritten and
 * did not cover the XR scene's custom ShaderMaterials. This bridge now forwards
 * only the authoritative presentation blend to XRSpatialAtmosphereAuthority.
 */
export class XRProjectTheaterModeAtmosphere {
    presentSpatialAtmosphereBlend;
    phase = 'default';
    blend = 0;
    targetBlend = 0;
    activeGeneration = 0;
    disposed = false;
    constructor(options = {}) {
        this.presentSpatialAtmosphereBlend = options.presentSpatialAtmosphereBlend ?? (() => undefined);
    }
    presentControllerSnapshot(snapshot) {
        if (this.disposed)
            return;
        if (snapshot.stage === 'transition-committed') {
            const target = snapshot.phase === 'maximized' ? 1 : 0;
            this.activeGeneration = snapshot.transitionGeneration;
            this.applyBlend(target, target, snapshot.transitionGeneration, snapshot.reason);
            this.phase = target > 0 ? 'theater' : 'default';
            return;
        }
        if (snapshot.stage === 'transition-rejected') {
            const target = snapshot.committedMode === 'maximized' ? 1 : 0;
            this.activeGeneration = snapshot.transitionGeneration;
            this.applyBlend(target, target, snapshot.transitionGeneration, snapshot.reason);
            this.phase = target > 0 ? 'theater' : 'default';
            return;
        }
        if (snapshot.stage === 'transition-interrupted'
            || snapshot.stage === 'binding-released'
            || snapshot.stage === 'disposed'
            || snapshot.phase === 'unbound'
            || snapshot.phase === 'disposed') {
            this.resetImmediate(snapshot.reason);
        }
    }
    presentVideoBlend(blend, targetBlend, generation, reason = 'video-presentation-blend') {
        if (this.disposed)
            return;
        const nextBlend = THREE.MathUtils.clamp(Number(blend) || 0, 0, 1);
        const nextTarget = THREE.MathUtils.clamp(Number(targetBlend) || 0, 0, 1);
        this.activeGeneration = Math.max(0, Math.round(Number(generation) || 0));
        this.phase = nextTarget > nextBlend + EPSILON ? 'entering-theater'
            : nextTarget < nextBlend - EPSILON ? 'leaving-theater'
                : nextTarget >= 1 - EPSILON ? 'theater' : 'default';
        this.applyBlend(nextBlend, nextTarget, this.activeGeneration, reason);
    }
    resetImmediate(reason = 'theater-atmosphere-reset') {
        if (this.disposed)
            return;
        this.applyBlend(0, 0, this.activeGeneration, reason);
        this.phase = 'default';
    }
    getReport() {
        return {
            authority: 'XRProjectTheaterModeAtmosphere-spatial-bridge-v2',
            phase: this.phase,
            blend: Number(this.blend.toFixed(5)),
            targetBlend: Number(this.targetBlend.toFixed(5)),
            activeGeneration: this.activeGeneration,
            protectedPresentationDomain: Object.freeze([
                'XRProjectsSpotlightPosterVideoSurface',
                'XR Projects bottom playback controls',
                'XR Project maximize/default authored mesh controls',
                'XR Project maximize/default developer primitive proxies',
                'JamOS XR developer and error panels',
            ]),
            outputAuthority: 'XRSpatialAtmosphereAuthority',
            rendererExposureWrites: false,
            bakedUILuminanceWrites: false,
            permanentFrameLoop: false,
            sceneTraversalDuringTransition: false,
        };
    }
    dispose(reason = 'theater-atmosphere-disposed') {
        if (this.disposed)
            return;
        this.resetImmediate(reason);
        this.disposed = true;
        this.phase = 'disposed';
    }
    applyBlend(blend, targetBlend, generation, reason) {
        this.blend = THREE.MathUtils.clamp(Number(blend) || 0, 0, 1);
        this.targetBlend = THREE.MathUtils.clamp(Number(targetBlend) || 0, 0, 1);
        this.presentSpatialAtmosphereBlend(this.blend, this.targetBlend, generation, reason);
    }
}
export default XRProjectTheaterModeAtmosphere;
