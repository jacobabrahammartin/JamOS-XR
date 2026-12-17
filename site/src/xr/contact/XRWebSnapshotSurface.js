import * as THREE from 'three';
import { RoundedVideoSpatialMaterial } from '../../RoundedVideoSpatialMaterial.js';
import { attachXRInteractionTarget, detachXRInteractionTarget, notifyXRInteractionTargetStateChanged } from '../../XRInteractionTargets.js';
import { getSharedXRInvisibleInteractionMaterial } from '../assets/JamOSXRBakedUILuminanceAuthority.js';
import { XRWebSnapshotDocumentSession } from './XRWebSnapshotDocumentSession.js';

const TARGET_ID = 'xr-contact-web-snapshot-viewport';
const PAGE_RING_SLOT_COUNT = 3;
const SCROLL_ENGAGE_THRESHOLD = 0.16;
const SCROLL_RELEASE_THRESHOLD = 0.08;
const SCROLL_MAX_VIEWPORTS_PER_SECOND = 1.58;
const SCROLL_RESPONSE_HZ = 12;
const SCROLL_RELEASE_DAMPING_HZ = 10;
const SCROLL_VELOCITY_EPSILON = 1.5;
const PAGE_PREFETCH_INTERVAL_MS = 86;
const AXIS_STALE_AFTER_MS = 180;
const DIRECT_HAND_SCROLL_COMMIT_METERS = 0.012;

function nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function controllerSourceId(controller, index) {
    return String(controller?.sourceId ?? controller?.id ?? controller?.handedness ?? `controller-${index}`);
}

function createCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(320, Math.round(width));
    canvas.height = Math.max(240, Math.round(height));
    return canvas;
}

function roundedPointInside(localX, localY, width, height, radius) {
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const r = Math.min(radius, halfW, halfH);
    const ax = Math.abs(localX);
    const ay = Math.abs(localY);
    if (ax > halfW || ay > halfH)
        return false;
    if (ax <= halfW - r || ay <= halfH - r)
        return true;
    const dx = ax - (halfW - r);
    const dy = ay - (halfH - r);
    return dx * dx + dy * dy <= r * r;
}

function installRoundedFrontFaceRaycast(mesh, width, height, cornerRadius) {
    const baseRaycast = mesh.raycast.bind(mesh);
    const worldNormal = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const localPoint = new THREE.Vector3();
    mesh.raycast = (raycaster, intersections) => {
        mesh.getWorldQuaternion(worldQuat);
        worldNormal.set(0, 0, 1).applyQuaternion(worldQuat).normalize();
        if (raycaster.ray.direction.dot(worldNormal) >= -1e-5)
            return;
        const localHits = [];
        baseRaycast(raycaster, localHits);
        for (const hit of localHits) {
            localPoint.copy(hit.point);
            mesh.worldToLocal(localPoint);
            if (roundedPointInside(localPoint.x, localPoint.y, width, height, cornerRadius))
                intersections.push(hit);
        }
    };
}

function expSmoothingAlpha(hz, dtSeconds) {
    return 1 - Math.exp(-Math.max(0, hz) * Math.max(0, dtSeconds));
}

const PAGE_RING_VERTEX_SHADER = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const PAGE_RING_FRAGMENT_SHADER = /* glsl */ `
    precision highp float;

    varying vec2 vUv;

    uniform sampler2D page0;
    uniform sampler2D page1;
    uniform sampler2D page2;
    uniform vec4 rect0;
    uniform vec4 rect1;
    uniform vec4 rect2;
    uniform vec3 enabledPages;
    uniform vec2 viewportPx;
    uniform float scrollY;
    uniform float radius;
    uniform float aspect;
    uniform vec3 backgroundColor;
    uniform float opacity;

    float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
    }

    bool insideRect(vec4 rect, float docX, float docY) {
        return docX >= rect.x
            && docX < rect.x + rect.z
            && docY >= rect.y
            && docY < rect.y + rect.w;
    }

    void main() {
        vec2 centeredUv = vUv - 0.5;
        vec2 correctedUv = centeredUv;
        correctedUv.x *= aspect;
        vec2 boxSize = vec2(0.5 * aspect, 0.5);
        float maxR = min(boxSize.x, boxSize.y);
        float r = clamp(radius, 0.0, maxR);
        float dist = sdRoundedBox(correctedUv, boxSize, r);
        float maskAlpha = 1.0 - smoothstep(-fwidth(dist), 0.0, dist);

        float docX = vUv.x * viewportPx.x;
        float docY = scrollY + (1.0 - vUv.y) * viewportPx.y;
        vec4 texColor = vec4(backgroundColor, 1.0);

        if (enabledPages.x > 0.5 && insideRect(rect0, docX, docY)) {
            float u = (docX - rect0.x) / max(rect0.z, 1.0);
            float pageY = (docY - rect0.y) / max(rect0.w, 1.0);
            texColor = texture2D(page0, vec2(u, 1.0 - pageY));
        }
        else if (enabledPages.y > 0.5 && insideRect(rect1, docX, docY)) {
            float u = (docX - rect1.x) / max(rect1.z, 1.0);
            float pageY = (docY - rect1.y) / max(rect1.w, 1.0);
            texColor = texture2D(page1, vec2(u, 1.0 - pageY));
        }
        else if (enabledPages.z > 0.5 && insideRect(rect2, docX, docY)) {
            float u = (docX - rect2.x) / max(rect2.z, 1.0);
            float pageY = (docY - rect2.y) / max(rect2.w, 1.0);
            texColor = texture2D(page2, vec2(u, 1.0 - pageY));
        }

        texColor.a *= maskAlpha * opacity;
        if (texColor.a < 0.01)
            discard;
        gl_FragColor = texColor;
    }
`;

class XRWebSnapshotPageRingMaterial extends THREE.ShaderMaterial {
    constructor({ viewportWidthPx, viewportHeightPx, worldWidth, worldHeight, cornerRadiusWorld }) {
        const normalizedRadius = worldHeight > 0
            ? THREE.MathUtils.clamp(cornerRadiusWorld / Math.max(worldHeight, 0.0001), 0, 0.5)
            : 0.04;
        super({
            uniforms: {
                page0: { value: null },
                page1: { value: null },
                page2: { value: null },
                rect0: { value: new THREE.Vector4() },
                rect1: { value: new THREE.Vector4() },
                rect2: { value: new THREE.Vector4() },
                enabledPages: { value: new THREE.Vector3() },
                viewportPx: { value: new THREE.Vector2(viewportWidthPx, viewportHeightPx) },
                scrollY: { value: 0 },
                radius: { value: normalizedRadius },
                aspect: { value: worldWidth / Math.max(worldHeight, 0.0001) },
                backgroundColor: { value: new THREE.Color('#07131b') },
                opacity: { value: 1 },
            },
            vertexShader: PAGE_RING_VERTEX_SHADER,
            fragmentShader: PAGE_RING_FRAGMENT_SHADER,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            depthTest: true,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
            toneMapped: false,
        });
        // PASS69.509: this shader is used only on XRWebSnapshotVisualSurface, a
        // single PlaneGeometry. Rendering transparent DoubleSide as two ordered passes
        // produces no additional surface information here.
        this.forceSinglePass = true;
        this.userData.jamosXRMaterialAuthority = 'contact-gpu-page-ring';
        this.userData.jamosXRTransparentSinglePassCertification = 'contact-page-ring-planar-surface';
    }

    setScrollY(value) {
        this.uniforms.scrollY.value = Math.max(0, Number(value) || 0);
    }

    setSlot(index, texture, rect) {
        const slot = THREE.MathUtils.clamp(Math.round(Number(index) || 0), 0, PAGE_RING_SLOT_COUNT - 1);
        this.uniforms[`page${slot}`].value = texture ?? null;
        const rectUniform = this.uniforms[`rect${slot}`].value;
        if (rect)
            rectUniform.set(rect.x, rect.y, rect.width, rect.height);
        else
            rectUniform.set(0, 0, 1, 1);
        this.uniforms.enabledPages.value.setComponent(slot, texture && rect ? 1 : 0);
    }

    clearSlots() {
        for (let index = 0; index < PAGE_RING_SLOT_COUNT; index += 1)
            this.setSlot(index, null, null);
    }
}

/**
 * Generated rounded visual + exact invisible interaction surface that clamps over
 * the authored Contact GLB's information_panel. The mesh never moves while the
 * document scrolls: only one fixed CanvasTexture viewport is recomposited.
 */
export class XRWebSnapshotSurface {
    constructor(options = {}) {
        this.parent = options.parent;
        this.width = Math.max(0.1, Number(options.width) || 1);
        this.height = Math.max(0.1, Number(options.height) || 0.6);
        this.cornerRadius = Math.max(0.001, Number(options.cornerRadius) || this.height * 0.04);
        this.visualZ = Number(options.visualZ) || 0;
        this.hitZOffset = Math.max(0.0005, Number(options.hitZOffset) || 0.0025);
        this.onFrameWorkRequest = options.onFrameWorkRequest ?? (() => {});
        this.onHoverChange = options.onHoverChange ?? (() => {});
        const aspect = this.width / Math.max(0.0001, this.height);
        const requestedWidth = Math.round(options.textureWidthPx ?? 3072);
        const textureWidth = Math.max(1536, Math.min(3072, requestedWidth));
        const textureHeight = Math.max(900, Math.min(2048, Math.round(textureWidth / Math.max(0.0001, aspect))));
        this.canvas = createCanvas(textureWidth, textureHeight);
        this.context = this.canvas.getContext('2d', { alpha: false, desynchronized: true });
        if (this.context) {
            this.context.imageSmoothingEnabled = true;
            this.context.imageSmoothingQuality = 'high';
        }
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.generateMipmaps = false;
        this.texture.minFilter = THREE.LinearFilter;
        this.texture.magFilter = THREE.LinearFilter;
        this.texture.anisotropy = 8;
        this.material = new RoundedVideoSpatialMaterial(this.texture, {
            opacity: 1,
            radius: 0.04,
            depthTest: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
            toneMapped: false,
            renderOrder: 742,
        });
        this.material.setSpatialPanelSizing(this.width, this.height, this.cornerRadius);
        // The status material is likewise bound only to the same planar visual mesh.
        this.material.forceSinglePass = true;
        this.material.userData.jamosXRTransparentSinglePassCertification = 'contact-status-planar-surface';
        this.pageRingMaterial = new XRWebSnapshotPageRingMaterial({
            viewportWidthPx: this.canvas.width,
            viewportHeightPx: this.canvas.height,
            worldWidth: this.width,
            worldHeight: this.height,
            cornerRadiusWorld: this.cornerRadius,
        });
        this.pageTextures = new Map();
        this.pageRingPages = [];
        this.pageTextureUploadRequests = 0;
        this.pageTextureUploadsCompleted = 0;
        this.pageTextureDisposals = 0;
        this.ringRotations = 0;
        this.pageRingCommitCount = 0;
        this.canvasFullUploadRequests = 0;
        this.lastRingCommitCanvasUploadCount = null;
        this.lastRingSignature = '';
        this.root = new THREE.Group();
        this.root.name = 'XRWebSnapshotSurfaceRoot';
        this.root.userData.jamosXRVisualOwner = 'XRWebSnapshotSurface';
        this.root.userData.jamosXRTransformAuthority = 'authored-information-panel-clamped-generated-surface';
        this.root.userData.jamosXRScrollAuthority = 'fixed-mesh-gpu-page-ring';
        this.visualMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), this.material);
        this.visualMesh.name = 'XRWebSnapshotVisualSurface';
        this.visualMesh.position.z = this.visualZ;
        this.visualMesh.frustumCulled = false;
        this.visualMesh.renderOrder = 742;
        this.visualMesh.userData.jamosXRGeneratedContentSurface = true;
        this.visualMesh.userData.jamosXRAuthoredGLBMaterialUntouched = true;
        this.hitMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.width, this.height), getSharedXRInvisibleInteractionMaterial());
        this.hitMesh.name = 'XRWebSnapshotInteractionSurface';
        this.hitMesh.position.z = this.visualZ + this.hitZOffset;
        this.hitMesh.visible = false;
        this.hitMesh.userData.jamosXRInputOnlyHitTarget = true;
        this.hitMesh.userData.jamosXRNoRenderedPixels = true;
        this.hitMesh.userData.jamosXRInputActive = false;
        this.hitMesh.userData.ignoreXRRaycast = true;
        this.hitMesh.userData.jamosXRPrimitiveProxyGroup = 'xr-contact-web-snapshot';
        installRoundedFrontFaceRaycast(this.hitMesh, this.width, this.height, this.cornerRadius);
        this.root.add(this.visualMesh, this.hitMesh);
        this.parent.add(this.root);
        this.session = new XRWebSnapshotDocumentSession({
            pageRenderWidthPx: this.canvas.width,
            pageGapPx: 0,
            maxCachedPages: PAGE_RING_SLOT_COUNT,
            onProgress: (progress) => {
                this.loadProgress = progress;
                if (this.state !== 'ready' && this.visualMesh.material === this.material)
                    this.draw(true);
            },
            onPageRasterReady: (record) => {
                if (!this.suspended) {
                    this.ensurePageTexture(record);
                    this.syncPageRingPresentation('page-raster-ready');
                }
                this.onFrameWorkRequest('web-snapshot-page-raster-ready');
            },
            onPageRasterEvicted: (record, reason) => {
                this.disposePageTexture(record?.pageNumber, reason);
            },
        });
        this.state = 'closed';
        this.title = 'XR Web Snapshot';
        this.snapshotId = null;
        this.snapshotRevision = null;
        this.generation = 0;
        this.targetsAttached = false;
        this.interactionActive = false;
        this.hovered = false;
        this.suspended = false;
        this.loadProgress = null;
        this.lastError = null;
        this.scrollY = 0;
        this.scrollVelocity = 0;
        this.axisTarget = 0;
        this.axisEngaged = false;
        this.axisSourceId = null;
        this.lastAxisAt = 0;
        this.lastUpdateAt = 0;
        this.lastPrefetchAt = 0;
        this.handScrollOwnerSourceId = null;
        this.handScrollKind = null;
        this.worldScaleScratch = new THREE.Vector3(1, 1, 1);
        this.draw(true);
    }

    ensurePageTexture(record) {
        const pageNumber = Math.max(1, Math.round(Number(record?.pageNumber) || 0));
        if (!pageNumber || !record?.bitmap)
            return null;
        const existing = this.pageTextures.get(pageNumber);
        if (existing)
            return existing;
        const texture = new THREE.Texture(record.bitmap);
        texture.name = `XRWebSnapshotPageTexture-${pageNumber}`;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.flipY = false;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = 8;
        texture.onUpdate = () => {
            this.pageTextureUploadsCompleted += 1;
            texture.onUpdate = null;
        };
        texture.needsUpdate = true;
        this.pageTextures.set(pageNumber, texture);
        this.pageTextureUploadRequests += 1;
        return texture;
    }

    disposePageTexture(pageNumberInput, reason = 'page-texture-evict') {
        const pageNumber = Math.round(Number(pageNumberInput) || 0);
        const texture = this.pageTextures.get(pageNumber);
        if (!texture)
            return false;
        this.pageTextures.delete(pageNumber);
        try { texture.dispose(); } catch {}
        this.pageTextureDisposals += 1;
        this.root.userData.jamosXRContactLastPageTextureDisposal = `${pageNumber}:${reason}`;
        return true;
    }

    useStatusPresentation(reason = 'status-presentation') {
        const changed = this.visualMesh.material !== this.material;
        if (changed)
            this.visualMesh.material = this.material;
        this.root.userData.jamosXRContactSnapshotPresentation = 'status-canvas';
        this.root.userData.jamosXRContactSnapshotPresentationReason = reason;
        return changed;
    }

    getRingDirection() {
        if (Math.abs(this.scrollVelocity) > SCROLL_VELOCITY_EPSILON)
            return Math.sign(this.scrollVelocity);
        if (Math.abs(this.axisTarget) > 0.001)
            return Math.sign(this.axisTarget);
        return 0;
    }

    syncPageRingScroll() {
        this.pageRingMaterial.setScrollY(this.scrollY);
    }

    syncPageRingPresentation(reason = 'sync-page-ring') {
        if (this.state !== 'ready' || this.suspended)
            return false;
        const desiredPages = this.session.getPageRingPageNumbers(
            this.scrollY,
            this.canvas.height,
            PAGE_RING_SLOT_COUNT,
            this.getRingDirection(),
        );
        const visiblePages = this.session.getVisiblePageNumbers(this.scrollY, this.canvas.height, 0);
        const signature = desiredPages.join(',');
        if (signature === this.lastRingSignature
            && this.visualMesh.material === this.pageRingMaterial
            && desiredPages.every((pageNumber) => this.pageTextures.has(pageNumber))) {
            this.syncPageRingScroll();
            return true;
        }
        if (signature && signature !== this.lastRingSignature) {
            if (this.lastRingSignature)
                this.ringRotations += 1;
            this.lastRingSignature = signature;
        }
        this.pageRingPages = desiredPages;
        this.pageRingMaterial.clearSlots();
        for (let index = 0; index < PAGE_RING_SLOT_COUNT; index += 1) {
            const pageNumber = desiredPages[index];
            if (!pageNumber)
                continue;
            const layout = this.session.getPageLayout(pageNumber);
            const record = this.session.peekCachedPage(pageNumber);
            const texture = record ? this.ensurePageTexture(record) : null;
            if (!layout || !texture)
                continue;
            this.pageRingMaterial.setSlot(index, texture, {
                x: Math.round((this.canvas.width - layout.width) * 0.5),
                y: layout.y,
                width: layout.width,
                height: layout.height,
            });
        }
        this.syncPageRingScroll();
        const visibleReady = visiblePages.length > 0 && visiblePages.every((pageNumber) => this.pageTextures.has(pageNumber));
        if (visibleReady) {
            if (this.visualMesh.material !== this.pageRingMaterial) {
                this.visualMesh.material = this.pageRingMaterial;
                this.pageRingCommitCount += 1;
                this.lastRingCommitCanvasUploadCount = this.canvasFullUploadRequests;
            }
            this.root.userData.jamosXRContactSnapshotPresentation = 'gpu-page-ring';
            this.root.userData.jamosXRContactSnapshotPresentationReason = reason;
            return true;
        }
        const statusChanged = this.useStatusPresentation(`${reason}:visible-pages-pending`);
        if (statusChanged)
            this.draw(true);
        return false;
    }

    setLocalPosition(x, y, z = 0) {
        this.root.position.set(Number(x) || 0, Number(y) || 0, Number(z) || 0);
        this.root.updateMatrixWorld(true);
    }

    prepareLoading({ title = 'XR Web Snapshot', snapshotId = null, snapshotRevision = null } = {}) {
        this.state = 'loading-staged';
        this.title = String(title || 'XR Web Snapshot');
        this.snapshotId = snapshotId ? String(snapshotId) : null;
        this.snapshotRevision = snapshotRevision ? String(snapshotRevision) : null;
        this.scrollY = 0;
        this.scrollVelocity = 0;
        this.axisTarget = 0;
        this.axisEngaged = false;
        this.lastError = null;
        this.loadProgress = null;
        this.endHandScroll(null, 'prepare-loading:hand-scroll-reset');
        this.root.visible = true;
        this.useStatusPresentation('prepare-loading');
        this.draw(true);
    }

    async open({ pdfUrl, pageUrls = [], title = 'XR Web Snapshot', snapshotId = null, snapshotRevision = null }) {
        const generation = ++this.generation;
        this.state = 'loading';
        this.title = String(title || 'XR Web Snapshot');
        this.snapshotId = snapshotId ? String(snapshotId) : null;
        this.snapshotRevision = snapshotRevision ? String(snapshotRevision) : null;
        this.scrollY = 0;
        this.scrollVelocity = 0;
        this.axisTarget = 0;
        this.axisEngaged = false;
        this.lastError = null;
        this.loadProgress = null;
        this.endHandScroll(null, 'open-document:hand-scroll-reset');
        this.suspended = false;
        this.root.visible = true;
        this.useStatusPresentation('open-document-loading');
        this.draw(true);
        try {
            const accepted = await this.session.open({
                sourceId: snapshotId || pdfUrl,
                pdfUrl,
                pageUrls,
            });
            if (!accepted || generation !== this.generation)
                return false;
            this.state = 'ready';
            this.clampScroll();
            this.useStatusPresentation('document-layout-ready');
            this.draw(true);
            try {
                await this.ensureVisiblePages();
            }
            catch (error) {
                if (generation !== this.generation)
                    return false;
                this.state = 'failed';
                this.lastError = error;
                this.useStatusPresentation('document-page-load-failed');
                this.draw(true);
                return false;
            }
            if (generation !== this.generation)
                return false;
            this.syncPageRingPresentation('document-open-ready');
            return true;
        }
        catch (error) {
            if (generation !== this.generation)
                return false;
            this.state = 'failed';
            this.lastError = error;
            this.useStatusPresentation('document-open-failed');
            this.draw(true);
            return false;
        }
    }

    beginClose(reason = 'close-begin') {
        ++this.generation;
        this.setInteractionActive(false, `${reason}:interaction-off`);
        this.hovered = false;
        this.scrollVelocity = 0;
        this.axisTarget = 0;
        this.axisEngaged = false;
        this.axisSourceId = null;
        this.lastAxisAt = 0;
        this.endHandScroll(null, `${reason}:hand-scroll-cancel`);
        this.suspended = true;
        this.state = 'closing';
        this.session.abortPendingWork(`${reason}:document-abort`);
    }

    async close(reason = 'close') {
        ++this.generation;
        this.setInteractionActive(false, `${reason}:interaction-off`);
        this.state = 'closed';
        this.root.visible = false;
        this.hovered = false;
        this.scrollVelocity = 0;
        this.axisTarget = 0;
        this.axisEngaged = false;
        this.axisSourceId = null;
        this.lastAxisAt = 0;
        this.lastUpdateAt = 0;
        this.endHandScroll(null, `${reason}:hand-scroll-cancel`);
        this.suspended = false;
        await this.session.close(reason);
        this.pageRingMaterial.clearSlots();
        this.pageRingPages = [];
        this.lastRingSignature = '';
        this.useStatusPresentation(`${reason}:closed`);
        this.draw(true);
    }

    attachTarget() {
        if (this.targetsAttached)
            return;
        attachXRInteractionTarget(this.hitMesh, {
            id: TARGET_ID,
            kind: 'xr-contact-web-snapshot-viewport',
            object: this.hitMesh,
            root: this.root,
            layer: 'XR_UI_TARGETS',
            priority: 38,
            blocksRaycastBehind: true,
            acceptedModalities: ['controller'],
            acceptedInteractionTypes: ['ray-hover'],
            handRayScroll: {
                axis: 'y',
                root: this.root,
                isEnabled: (context) => this.canBeginHandScroll(context?.sourceId),
                isCaptureValid: (context) => this.isHandScrollCaptureValid(context?.sourceId),
                begin: (context) => this.beginHandScroll(context?.sourceId, 'distant-pinch'),
                move: (deltaMeters, totalDeltaMeters, context) => this.applyHandScrollDelta(deltaMeters, totalDeltaMeters, context, 'distant-pinch'),
                end: (context) => this.endHandScroll(context?.sourceId, 'distant-pinch-release'),
                cancel: (context) => this.endHandScroll(context?.sourceId, context?.reason ?? 'distant-pinch-cancel'),
            },
            directSurfaceScroll: {
                axis: 'y',
                root: this.root,
                commitMeters: DIRECT_HAND_SCROLL_COMMIT_METERS,
                isEnabled: (context) => this.canBeginHandScroll(context?.sourceId),
                isCaptureValid: (context) => this.isHandScrollCaptureValid(context?.sourceId),
                begin: (context) => this.beginHandScroll(context?.sourceId, 'direct-surface'),
                move: (deltaMeters, totalDeltaMeters, context) => this.applyHandScrollDelta(deltaMeters, totalDeltaMeters, context, 'direct-surface'),
                end: (context) => this.endHandScroll(context?.sourceId, 'direct-surface-release'),
                cancel: (context) => this.endHandScroll(context?.sourceId, context?.reason ?? 'direct-surface-cancel'),
            },
            hoverVisual: {
                root: this.visualMesh,
                profile: 'selection-glb',
                colorMode: 'native',
                ownershipKey: 'xr-contact-web-snapshot-viewport-no-additive-hover',
                bodyStrength: 0,
                textStrength: 0,
                rimStrength: 0,
                maxRimMeshes: 0,
                bodyShellMultiplier: 0,
                textShellMultiplier: 0,
                roundedPanel: null,
                surfaceContoursOnly: true,
                modeScope: 'global',
            },
            onHoverChange: (hovered) => {
                this.hovered = !!hovered;
                this.onHoverChange(this.hovered);
                if (!this.hovered) {
                    this.axisTarget = 0;
                    this.axisEngaged = false;
                    this.axisSourceId = null;
                }
            },
        });
        this.targetsAttached = true;
        this.syncInteractionTarget('target-attached');
    }

    detachTarget() {
        if (!this.targetsAttached)
            return;
        detachXRInteractionTarget(this.hitMesh);
        this.targetsAttached = false;
    }

    setInteractionActive(active, reason = 'interaction-state') {
        this.interactionActive = !!active && this.root.visible && !this.suspended;
        if (this.interactionActive)
            this.attachTarget();
        else
            this.endHandScroll(null, `${reason}:interaction-off`);
        this.syncInteractionTarget(reason);
    }

    syncInteractionTarget(reason) {
        const enabled = this.targetsAttached && this.interactionActive && this.root.visible && !this.suspended;
        const changed = this.hitMesh.visible !== enabled
            || this.hitMesh.userData.ignoreXRRaycast === enabled
            || this.hitMesh.userData.jamosXRInputActive !== enabled;
        this.hitMesh.visible = enabled;
        this.hitMesh.userData.ignoreXRRaycast = !enabled;
        this.hitMesh.userData.jamosXRInputActive = enabled;
        if (!enabled)
            this.hovered = false;
        if (changed)
            notifyXRInteractionTargetStateChanged(this.hitMesh, `web-snapshot:${reason}`);
    }

    canBeginHandScroll(sourceId) {
        const source = String(sourceId ?? '');
        if (!source || !this.root.visible || this.state !== 'ready' || this.suspended || !this.interactionActive || this.maxScrollY <= 0)
            return false;
        if (this.axisEngaged)
            return false;
        return !this.handScrollOwnerSourceId || this.handScrollOwnerSourceId === source;
    }

    isHandScrollCaptureValid(sourceId) {
        const source = String(sourceId ?? '');
        return !!source
            && this.handScrollOwnerSourceId === source
            && this.root.visible
            && this.state === 'ready'
            && !this.suspended
            && this.interactionActive;
    }

    beginHandScroll(sourceId, kind) {
        const source = String(sourceId ?? '');
        if (!this.canBeginHandScroll(source))
            return false;
        this.handScrollOwnerSourceId = source;
        this.handScrollKind = String(kind || 'hand');
        this.axisTarget = 0;
        this.axisEngaged = false;
        this.axisSourceId = null;
        this.scrollVelocity = 0;
        this.root.userData.jamosXRContactHandScrollOwner = source;
        this.root.userData.jamosXRContactHandScrollKind = this.handScrollKind;
        return true;
    }

    applyHandScrollDelta(deltaMetersInput, _totalDeltaMeters, context, kind) {
        const source = String(context?.sourceId ?? '');
        if (!this.isHandScrollCaptureValid(source))
            return false;
        const deltaMeters = Number(deltaMetersInput) || 0;
        if (Math.abs(deltaMeters) < 1e-5)
            return false;
        this.root.updateWorldMatrix?.(true, false);
        this.root.getWorldScale(this.worldScaleScratch);
        const worldHeight = Math.max(0.05, this.height * Math.abs(this.worldScaleScratch.y || 1));
        const previous = this.scrollY;
        // Direct touch and distant pinch both grab content: hand UP moves content
        // UP, which reveals content farther DOWN in the document.
        this.scrollY += deltaMeters * (this.canvas.height / worldHeight);
        this.clampScroll();
        const changed = Math.abs(this.scrollY - previous) > 0.05;
        const now = nowMs();
        if (changed) {
            this.syncPageRingScroll();
            this.syncPageRingPresentation(`hand-scroll:${kind}`);
            if (now - this.lastPrefetchAt >= PAGE_PREFETCH_INTERVAL_MS) {
                this.lastPrefetchAt = now;
                void this.ensureVisiblePages();
            }
            this.onFrameWorkRequest(`web-snapshot-hand-scroll:${kind}`);
        }
        return changed;
    }

    endHandScroll(sourceId, reason = 'hand-scroll-end') {
        const source = String(sourceId ?? '');
        if (!this.handScrollOwnerSourceId || (source && this.handScrollOwnerSourceId !== source))
            return false;
        this.handScrollOwnerSourceId = null;
        this.handScrollKind = null;
        delete this.root.userData.jamosXRContactHandScrollOwner;
        this.root.userData.jamosXRContactHandScrollEndReason = reason;
        if (this.state === 'ready')
            this.syncPageRingPresentation(`${reason}:hand-scroll-end`);
        return true;
    }

    claimDirectionalInput(controllers, nowInput) {
        if (!this.root.visible || this.state !== 'ready' || this.suspended || !this.interactionActive)
            return { kind: 'passed', reason: 'web-snapshot-not-scrollable' };
        if (this.handScrollOwnerSourceId)
            return { kind: 'consumed', reason: 'web-snapshot-hand-scroll-captured' };
        const now = Number(nowInput) || nowMs();
        for (let index = 0; index < (controllers?.length ?? 0); index += 1) {
            const controller = controllers[index];
            if (!controller?.connected)
                continue;
            const targetId = controller.lastTargetId ?? controller.currentTargetId ?? null;
            if (targetId !== TARGET_ID)
                continue;
            const rawY = Number(controller.rawThumbstickY);
            const axisY = Number.isFinite(rawY) && Math.abs(rawY) > 0.0001
                ? rawY
                : Number(controller.thumbstickY) || 0;
            const absAxis = Math.abs(axisY);
            if (!this.axisEngaged && absAxis >= SCROLL_ENGAGE_THRESHOLD)
                this.axisEngaged = true;
            else if (this.axisEngaged && absAxis <= SCROLL_RELEASE_THRESHOLD)
                this.axisEngaged = false;
            this.axisTarget = this.axisEngaged ? THREE.MathUtils.clamp(axisY, -1, 1) : 0;
            this.axisSourceId = controllerSourceId(controller, index);
            this.lastAxisAt = now;
            if (this.axisEngaged || Math.abs(this.scrollVelocity) > SCROLL_VELOCITY_EPSILON)
                this.onFrameWorkRequest('web-snapshot-scroll-input');
            return {
                kind: this.axisEngaged ? 'scroll-requested' : 'consumed',
                reason: this.axisEngaged ? 'web-snapshot-thumbstick-scroll' : 'web-snapshot-hover-neutral',
                sourceId: this.axisSourceId,
            };
        }
        return { kind: 'passed', reason: 'web-snapshot-no-hovered-controller' };
    }

    hasDirectionalInputWork(controllers) {
        if (!this.root.visible || this.state !== 'ready' || this.suspended || !this.interactionActive)
            return this.axisEngaged || Math.abs(this.scrollVelocity) > SCROLL_VELOCITY_EPSILON;
        if (this.axisEngaged || Math.abs(this.scrollVelocity) > SCROLL_VELOCITY_EPSILON)
            return true;
        for (let index = 0; index < (controllers?.length ?? 0); index += 1) {
            const controller = controllers[index];
            if (!controller?.connected)
                continue;
            const targetId = controller.lastTargetId ?? controller.currentTargetId ?? null;
            if (targetId !== TARGET_ID)
                continue;
            const rawY = Number(controller.rawThumbstickY);
            const axisY = Number.isFinite(rawY) && Math.abs(rawY) > 0.0001
                ? rawY
                : Number(controller.thumbstickY) || 0;
            if (Math.abs(axisY) >= SCROLL_ENGAGE_THRESHOLD)
                return true;
        }
        return false;
    }

    update(nowInput = nowMs()) {
        if (this.suspended || !this.root.visible)
            return false;
        const now = Number(nowInput) || nowMs();
        const dt = this.lastUpdateAt > 0
            ? THREE.MathUtils.clamp((now - this.lastUpdateAt) / 1000, 1 / 240, 0.05)
            : 1 / 60;
        this.lastUpdateAt = now;
        if (this.lastAxisAt > 0 && now - this.lastAxisAt > AXIS_STALE_AFTER_MS) {
            this.axisTarget = 0;
            this.axisEngaged = false;
            this.axisSourceId = null;
        }
        const targetVelocity = this.axisTarget * this.canvas.height * SCROLL_MAX_VIEWPORTS_PER_SECOND;
        const rate = Math.abs(this.axisTarget) > 0.001 ? SCROLL_RESPONSE_HZ : SCROLL_RELEASE_DAMPING_HZ;
        const alpha = expSmoothingAlpha(rate, dt);
        this.scrollVelocity = THREE.MathUtils.lerp(this.scrollVelocity, targetVelocity, alpha);
        if (Math.abs(this.axisTarget) <= 0.001 && Math.abs(this.scrollVelocity) < SCROLL_VELOCITY_EPSILON)
            this.scrollVelocity = 0;
        let changed = false;
        if (this.state === 'ready' && Math.abs(this.scrollVelocity) > 0) {
            const previous = this.scrollY;
            this.scrollY += this.scrollVelocity * dt;
            this.clampScroll();
            if (Math.abs(this.scrollY - previous) > 0.05) {
                changed = true;
                this.syncPageRingScroll();
                this.syncPageRingPresentation('controller-scroll');
                if (now - this.lastPrefetchAt >= PAGE_PREFETCH_INTERVAL_MS) {
                    this.lastPrefetchAt = now;
                    void this.ensureVisiblePages();
                }
            }
            else if ((this.scrollY <= 0 && this.scrollVelocity < 0)
                || (this.scrollY >= this.maxScrollY && this.scrollVelocity > 0)) {
                this.scrollVelocity = 0;
            }
        }
        if (this.hasActiveFrameWork())
            this.onFrameWorkRequest('web-snapshot-scroll-inertia');
        return changed;
    }

    get maxScrollY() {
        return Math.max(0, this.session.documentHeightPx - this.canvas.height);
    }

    clampScroll() {
        this.scrollY = THREE.MathUtils.clamp(Number(this.scrollY) || 0, 0, this.maxScrollY);
    }

    async ensureVisiblePages() {
        if (this.state !== 'ready' || this.suspended)
            return;
        const pages = this.session.getPageRingPageNumbers(
            this.scrollY,
            this.canvas.height,
            PAGE_RING_SLOT_COUNT,
            this.getRingDirection(),
        );
        await this.session.ensurePages(pages);
        for (const pageNumber of pages) {
            const record = this.session.peekCachedPage(pageNumber);
            if (record)
                this.ensurePageTexture(record);
        }
        this.syncPageRingPresentation('ensure-page-ring');
    }

    suspend(reason = 'xr-visibility-suspended') {
        if (this.suspended)
            return;
        this.suspended = true;
        this.endHandScroll(null, `${reason}:hand-scroll-cancel`);
        this.scrollVelocity = 0;
        this.axisTarget = 0;
        this.axisEngaged = false;
        this.axisSourceId = null;
        this.session.suspend(reason);
        this.syncInteractionTarget(`${reason}:suspend`);
    }

    resume(reason = 'xr-visibility-resumed') {
        if (!this.suspended)
            return;
        this.suspended = false;
        this.session.resume(reason);
        this.syncInteractionTarget(`${reason}:resume`);
        if (this.state === 'ready') {
            void this.ensureVisiblePages();
            this.syncPageRingPresentation(`${reason}:resume`);
        }
    }

    draw(forceTextureUpdate = false) {
        const ctx = this.context;
        if (!ctx)
            return;
        ctx.save();
        ctx.fillStyle = '#07131b';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        if (this.state === 'ready')
            this.drawStatus(ctx, `Loading ${this.title}…`, 'Preparing GPU-resident XR snapshot pages…');
        else if (this.state === 'failed')
            this.drawStatus(ctx, 'Snapshot unavailable', 'The live site remains available from the Contact card.');
        else if (this.state === 'closed')
            this.drawStatus(ctx, 'Jam OS XR', 'Select a Contact card to explore its XR web snapshot.');
        else
            this.drawLoading(ctx);
        ctx.restore();
        if (forceTextureUpdate) {
            this.texture.needsUpdate = true;
            this.canvasFullUploadRequests += 1;
        }
    }

    drawLoading(ctx) {
        const progress = this.loadProgress;
        const fraction = progress?.total > 0 ? THREE.MathUtils.clamp(progress.loaded / progress.total, 0, 1) : null;
        const stage = String(progress?.stage ?? 'preparing');
        const detail = stage === 'loading-local-pages'
            ? 'Preparing packaged XR snapshot pages…'
            : stage === 'local-pages-ready'
                ? 'Preparing first visible page…'
                : fraction == null
                    ? 'Preparing local XR web snapshot…'
                    : `${Math.round(fraction * 100)}%`;
        this.drawStatus(ctx, `Loading ${this.title}…`, detail);
        if (fraction != null) {
            const width = this.canvas.width * 0.46;
            const height = Math.max(12, this.canvas.height * 0.016);
            const x = (this.canvas.width - width) * 0.5;
            const y = this.canvas.height * 0.59;
            ctx.fillStyle = '#163641';
            ctx.fillRect(x, y, width, height);
            ctx.fillStyle = '#51d8ff';
            ctx.fillRect(x, y, width * fraction, height);
        }
    }

    drawStatus(ctx, heading, detail) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#8eeaff';
        ctx.font = `700 ${Math.max(34, Math.round(this.canvas.height * 0.058))}px system-ui, sans-serif`;
        ctx.fillText(String(heading), this.canvas.width * 0.5, this.canvas.height * 0.43);
        ctx.fillStyle = '#cbe8f1';
        ctx.font = `400 ${Math.max(20, Math.round(this.canvas.height * 0.028))}px system-ui, sans-serif`;
        const text = String(detail ?? '');
        ctx.fillText(text.length > 96 ? `${text.slice(0, 93)}…` : text, this.canvas.width * 0.5, this.canvas.height * 0.5);
    }

    hasActiveFrameWork() {
        return !this.suspended && Math.abs(this.scrollVelocity) > SCROLL_VELOCITY_EPSILON;
    }

    getInteractiveRoots() {
        return this.hitMesh.visible && !this.hitMesh.userData.ignoreXRRaycast ? [this.hitMesh] : [];
    }

    getDiagnostics() {
        return {
            owner: 'XRWebSnapshotSurface',
            state: this.state,
            title: this.title,
            snapshotId: this.snapshotId,
            snapshotRevision: this.snapshotRevision,
            rootVisible: this.root.visible,
            interactionActive: this.interactionActive,
            targetsAttached: this.targetsAttached,
            hovered: this.hovered,
            suspended: this.suspended,
            scrollY: this.scrollY,
            maxScrollY: this.maxScrollY,
            scrollVelocity: this.scrollVelocity,
            axisEngaged: this.axisEngaged,
            axisSourceId: this.axisSourceId,
            textureSize: [this.canvas.width, this.canvas.height],
            worldSize: [this.width, this.height],
            cornerRadius: this.cornerRadius,
            visualZ: this.visualZ,
            hitZ: this.visualZ + this.hitZOffset,
            pageSeamsPx: this.session.pageGapPx,
            textureSampling: { minFilter: 'LinearFilter', magFilter: 'LinearFilter', anisotropy: this.texture.anisotropy, mipmaps: false },
            pageRing: {
                slotCount: PAGE_RING_SLOT_COUNT,
                activePages: [...this.pageRingPages],
                residentTexturePages: [...this.pageTextures.keys()].sort((a, b) => a - b),
                residentTextureCount: this.pageTextures.size,
                ringRotations: this.ringRotations,
                ringCommits: this.pageRingCommitCount,
                pageTextureUploadRequests: this.pageTextureUploadRequests,
                pageTextureUploadsCompleted: this.pageTextureUploadsCompleted,
                pageTextureDisposals: this.pageTextureDisposals,
                canvasFullUploadRequests: this.canvasFullUploadRequests,
                canvasFullUploadsSinceLastRingCommit: this.lastRingCommitCanvasUploadCount == null
                    ? null
                    : this.canvasFullUploadRequests - this.lastRingCommitCanvasUploadCount,
                presentation: this.visualMesh.material === this.pageRingMaterial ? 'gpu-page-ring' : 'status-canvas',
            },
            joystickScroll: { engageThreshold: SCROLL_ENGAGE_THRESHOLD, releaseThreshold: SCROLL_RELEASE_THRESHOLD, axisConvention: 'positive-y-scrolls-down', staleSafetyMs: AXIS_STALE_AFTER_MS },
            handScroll: { ownerSourceId: this.handScrollOwnerSourceId, kind: this.handScrollKind, directCommitMeters: DIRECT_HAND_SCROLL_COMMIT_METERS, distantCommitMeters: 0.030, contentGrabConvention: 'positive-local-y-increases-scrollY' },
            pdf: this.session.getDiagnostics(),
        };
    }

    dispose() {
        ++this.generation;
        this.setInteractionActive(false, 'dispose');
        this.detachTarget();
        void this.session.close('surface-dispose');
        this.visualMesh.geometry.dispose();
        this.hitMesh.geometry.dispose();
        this.material.dispose();
        this.pageRingMaterial.dispose();
        for (const texture of this.pageTextures.values()) {
            try { texture.dispose(); } catch {}
        }
        this.pageTextures.clear();
        this.texture.dispose();
        this.canvas.width = 1;
        this.canvas.height = 1;
        this.root.removeFromParent();
    }
}

export const XR_WEB_SNAPSHOT_VIEWPORT_TARGET_ID = TARGET_ID;
