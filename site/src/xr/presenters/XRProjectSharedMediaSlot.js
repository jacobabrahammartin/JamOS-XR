import * as THREE from 'three';
import { registerAuthoredXRUIRoot, unregisterXRBakedUILuminanceRoot, } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
function createRoundedPlaneGeometry(width, height, radius, segments = 10) {
    const r = Math.max(0, Math.min(radius, width * 0.5, height * 0.5));
    const x = -width / 2;
    const y = -height / 2;
    const shape = new THREE.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + width - r, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + r);
    shape.lineTo(x + width, y + height - r);
    shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    shape.lineTo(x + r, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    const geometry = new THREE.ShapeGeometry(shape, segments);
    geometry.computeBoundingBox();
    return geometry;
}
export class XRProjectSharedMediaSlot {
    root = new THREE.Group();
    backing;
    canvas;
    posterTexture = null;
    liveTexture = null;
    state = 'released';
    emptyTexture;
    constructor(options) {
        this.root.name = 'XRProjectUpperMediaGlassRoot';
        this.root.userData.jamosXRProjectMediaSlotPolicy = 'upper-media-glass-one-shared-slot-poster-video-swap';
        this.root.userData.jamosXRProjectMediaSlotHasSeparatePreviewWindow = false;
        this.root.userData.jamosXRProjectMediaSlotHasSeparateViewportWindow = false;
        this.root.userData.jamosXRProjectMediaScreen = 'upper-half-same-width-stops-before-dock';
        this.emptyTexture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1, THREE.RGBAFormat);
        this.emptyTexture.name = 'XRProjectMediaEmptyTexture';
        this.emptyTexture.colorSpace = THREE.SRGBColorSpace;
        this.emptyTexture.needsUpdate = true;
        const backingMaterial = new THREE.MeshBasicMaterial({
            color: 0x79f6ff,
            transparent: true,
            opacity: 0.18,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        backingMaterial.name = 'XRProjectUpperMediaGlassBackingMaterial';
        this.backing = new THREE.Mesh(createRoundedPlaneGeometry(options.width, options.height, options.cornerRadius), backingMaterial);
        this.backing.name = 'XRProjectUpperMediaGlassBacking_Generated';
        this.backing.renderOrder = options.renderOrder - 1;
        this.backing.userData.jamosXRProjectUpperMediaGlassBacking = true;
        this.root.add(this.backing);
        const material = new THREE.MeshBasicMaterial({
            map: this.emptyTexture,
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            depthTest: true,
            toneMapped: false,
            side: THREE.DoubleSide,
        });
        material.name = 'XRProjectUpperMediaCanvasMaterial';
        this.canvas = new THREE.Mesh(createRoundedPlaneGeometry(options.width * 0.965, options.height * 0.92, options.cornerRadius * 0.82), material);
        this.canvas.name = 'XRProjectSharedMediaCanvas_UpperGlassOneSlot';
        this.canvas.position.z = 0.01;
        this.canvas.renderOrder = options.renderOrder;
        this.canvas.userData.jamosXRProjectMediaCanvas = true;
        this.canvas.userData.jamosXRProjectMediaCanvasPolicy = 'upper-rounded-canvas-one-slot-poster-video-swap';
        this.root.add(this.canvas);
        const contract = {
            id: `xr-project-shared-media-slot:${this.root.uuid}`,
            src: 'procedural://XRProjectSharedMediaSlot',
            kind: 'project-ui',
            owner: 'XRProjectSharedMediaSlot',
            semanticRole: 'projects-shared-poster-video-slot',
            activation: 'route-active',
            visibleWhen: 'focused Projects card owns poster or live video content',
            dormantWhen: 'Projects media slot is released',
            disposePolicy: 'dispose-on-session-end',
            updatePolicy: 'dirty-only',
        };
        registerAuthoredXRUIRoot(this.root, contract);
        options.parent.add(this.root);
    }
    setTexture(texture, state, reason) {
        this.state = state;
        if (state === 'poster')
            this.posterTexture = texture;
        if (state === 'live-video')
            this.liveTexture = texture;
        if (state === 'released')
            this.liveTexture = null;
        const chosen = state === 'live-video' ? this.liveTexture : this.posterTexture;
        const nextTexture = chosen ?? this.emptyTexture;
        if (nextTexture.colorSpace !== THREE.SRGBColorSpace)
            nextTexture.colorSpace = THREE.SRGBColorSpace;
        this.canvas.material.map = nextTexture;
        this.canvas.material.opacity = chosen ? 1 : 0;
        // The map remains non-null for the material lifetime, so content swaps do
        // not alter shader defines, material UUID, or lighting ownership.
        this.root.visible = !!chosen;
        this.backing.visible = !!chosen;
        this.canvas.visible = !!chosen;
        this.root.userData.jamosXRProjectMediaState = state;
        this.root.userData.jamosXRProjectMediaReason = reason;
        this.root.userData.jamosXRProjectMediaTextureBound = !!chosen;
        this.root.userData.jamosXRProjectMediaSlotRuntime = state === 'live-video' ? 'focused-card-live-video' : 'poster-first-frame';
    }
    releaseLiveVideo(reason) {
        this.liveTexture = null;
        this.setTexture(this.posterTexture, 'poster', `${reason}:restore-poster`);
    }
    getReport() {
        return {
            name: this.root.name,
            state: this.state,
            textureBound: this.canvas.material.map !== this.emptyTexture,
            policy: this.root.userData.jamosXRProjectMediaSlotPolicy,
            noSeparatePreviewWindow: true,
            noSeparateViewportWindow: true,
            upperMediaGlass: true,
            backingVisible: this.backing.visible,
            materialUuid: this.canvas.material.uuid,
            materialAuthority: this.canvas.material.userData.jamosXRMaterialAuthority ?? 'central-unlit-ui',
        };
    }
    dispose() {
        unregisterXRBakedUILuminanceRoot(this.root);
        this.root.parent?.remove(this.root);
        this.emptyTexture.dispose();
    }
}
