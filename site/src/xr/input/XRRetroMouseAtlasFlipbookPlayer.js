import * as THREE from 'three';
const DEFAULT_LAYOUT = {
    columns: 1,
    rows: 1,
    frameWidthPx: 64,
    frameHeightPx: 64,
    textureWidthPx: 64,
    textureHeightPx: 64,
    paddingPx: 0,
    spacingPx: 0,
    origin: 'top-left',
};
const DEFAULT_CLIP_MAP = {
    arrow: 'arrowIdle',
    hover: 'hoverHandOpen',
    press: 'pressPulse',
    grabForward: 'grabForward',
    grabHold: 'grabHold',
    release: 'releaseBackward',
    disabled: 'disabled',
};
const DEFAULT_WORLD_SIZE = 0.055;
const EPSILON = 0.000001;
function clamp01(value) {
    return Math.min(1, Math.max(0, value));
}
function safePositive(value, fallback) {
    return Number.isFinite(value) && value !== undefined && value > 0 ? value : fallback;
}
function mergeLayout(input) {
    const layout = { ...DEFAULT_LAYOUT, ...(input ?? {}) };
    const frameWidthPx = safePositive(layout.frameWidthPx, DEFAULT_LAYOUT.frameWidthPx);
    const frameHeightPx = safePositive(layout.frameHeightPx, DEFAULT_LAYOUT.frameHeightPx);
    const columns = Math.max(1, Math.floor(safePositive(layout.columns, DEFAULT_LAYOUT.columns)));
    const rows = Math.max(1, Math.floor(safePositive(layout.rows, DEFAULT_LAYOUT.rows)));
    return {
        columns,
        rows,
        frameWidthPx,
        frameHeightPx,
        textureWidthPx: safePositive(layout.textureWidthPx, columns * frameWidthPx),
        textureHeightPx: safePositive(layout.textureHeightPx, rows * frameHeightPx),
        paddingPx: Math.max(0, layout.paddingPx ?? 0),
        spacingPx: Math.max(0, layout.spacingPx ?? 0),
        origin: layout.origin === 'bottom-left' ? 'bottom-left' : 'top-left',
    };
}
function materialForAtlas(texture, options) {
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        color: 0xffffff,
        transparent: true,
        opacity: clamp01(options.opacity ?? 1),
        alphaTest: Math.max(0, options.alphaTest ?? 0.01),
        depthTest: true,
        depthWrite: false,
        side: THREE.DoubleSide,
    });
    material.forceSinglePass = true;
    material.userData.jamosXRTransparentSinglePassCertification = 'PASS69.509-XRRetroMouseAtlasFlipbookPlayer-explicit-PlaneGeometry';
    return material;
}
function disposeObjectMaterial(material) {
    if (Array.isArray(material)) {
        for (const item of material)
            item.dispose();
        return;
    }
    material.dispose();
}
export class XRRetroMouseAtlasFlipbookPlayer {
    group = new THREE.Group();
    plane;
    textureLoader;
    ownsTexture;
    textureUrl;
    clips = new Map();
    frameDefinitions;
    clipMap;
    defaultFrameSizePx;
    defaultAnchorPx;
    defaultFrameDurationSeconds;
    worldSize;
    baseOpacity;
    texture;
    material;
    enabled;
    disposed = false;
    currentClipName = null;
    currentClip = null;
    currentFrameIndex = 0;
    direction = 1;
    frameAccumulatorSeconds = 0;
    currentIntent = 'arrow';
    wasGrabbing = false;
    wasPressed = false;
    releaseInProgress = false;
    pressPulseInProgress = false;
    uvAttributeNeedsUpdate = true;
    lastResolvedTextureWidth = 1;
    lastResolvedTextureHeight = 1;
    layout;
    constructor(options = {}) {
        this.textureLoader = options.textureLoader ?? new THREE.TextureLoader();
        this.texture = options.texture ?? null;
        this.ownsTexture = !options.texture && !!(options.textureUrl ?? options.manifest?.textureUrl);
        this.textureUrl = options.textureUrl ?? options.manifest?.textureUrl ?? null;
        this.enabled = options.enabled !== false;
        this.worldSize = Math.max(0.001, options.worldSize ?? DEFAULT_WORLD_SIZE);
        this.baseOpacity = clamp01(options.opacity ?? 1);
        this.defaultFrameSizePx = {
            width: safePositive(options.defaultFrameSizePx?.width, options.layout?.frameWidthPx ?? options.manifest?.layout?.frameWidthPx ?? DEFAULT_LAYOUT.frameWidthPx),
            height: safePositive(options.defaultFrameSizePx?.height, options.layout?.frameHeightPx ?? options.manifest?.layout?.frameHeightPx ?? DEFAULT_LAYOUT.frameHeightPx),
        };
        this.defaultAnchorPx = options.apexOffsetPx ?? { x: 0, y: -14 };
        this.defaultFrameDurationSeconds = Math.max(EPSILON, (options.defaultFrameDurationMs ?? 1000 / Math.max(1, options.fallbackClipFps ?? 24)) / 1000);
        this.frameDefinitions = options.manifest?.frames ?? {};
        this.clipMap = { ...DEFAULT_CLIP_MAP, ...(options.clipMap ?? {}) };
        this.layout = mergeLayout({ ...(options.manifest?.layout ?? {}), ...(options.layout ?? {}) });
        this.configureTexture(options);
        this.material = materialForAtlas(this.texture, options);
        this.plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
        this.plane.name = 'XRRetroMouseAtlasFlipbookPlane';
        this.plane.frustumCulled = false;
        this.plane.renderOrder = options.renderOrder ?? 1010;
        this.group.name = options.name ?? 'XRRetroMouseAtlasFlipbookPlayer';
        this.group.visible = this.enabled;
        this.group.add(this.plane);
        const clipSource = {
            ...(options.manifest?.clips ?? {}),
            ...(options.clips ?? {}),
        };
        this.rebuildClips(clipSource);
        this.setClip(options.manifest?.defaultClip ?? this.clipMap.arrow, true);
        if (options.root)
            options.root.add(this.group);
    }
    get isDisposed() {
        return this.disposed;
    }
    get isEnabled() {
        return this.enabled && !this.disposed;
    }
    get activeClipName() {
        return this.currentClipName;
    }
    get activeIntent() {
        return this.currentIntent;
    }
    get hasAtlasTexture() {
        return !!this.texture;
    }
    get isGrabOrReleaseActive() {
        const clipName = this.currentClipName;
        return this.currentIntent === 'grab-start'
            || this.currentIntent === 'grab-hold'
            || this.currentIntent === 'grab-release'
            || clipName === this.clipMap.grabForward
            || clipName === this.clipMap.grabHold
            || clipName === this.clipMap.release
            || this.releaseInProgress;
    }
    setEnabled(enabled) {
        if (this.disposed)
            return;
        this.enabled = !!enabled;
        this.group.visible = this.enabled;
    }
    setVisible(visible) {
        if (this.disposed)
            return;
        this.group.visible = this.enabled && !!visible;
    }
    preload() {
        if (this.disposed || this.texture || !this.textureUrl)
            return;
        this.texture = this.textureLoader.load(this.textureUrl);
        this.configureTextureObject(this.texture, {});
        const mapTopologyChanged = !!this.material.map !== !!this.texture;
        this.material.map = this.texture;
        if (mapTopologyChanged)
            this.material.needsUpdate = true;
        this.resolveTextureDimensions();
        this.uvAttributeNeedsUpdate = true;
    }
    reset(intent = 'arrow') {
        if (this.disposed)
            return;
        this.currentIntent = intent;
        this.wasGrabbing = false;
        this.wasPressed = false;
        this.releaseInProgress = false;
        this.pressPulseInProgress = false;
        this.frameAccumulatorSeconds = 0;
        this.direction = 1;
        this.setClip(this.clipForIntent(intent), true);
    }
    setCursorState(state) {
        if (this.disposed)
            return;
        const visible = state.visible !== false && !state.magnifierActive;
        this.setVisible(visible);
        if (!visible)
            return;
        const pressedStarted = state.pressed && !this.wasPressed;
        const grabbingStarted = state.grabbing && !this.wasGrabbing;
        const grabbingEnded = !state.grabbing && this.wasGrabbing;
        if (state.magnifierActive) {
            this.setIntent('disabled');
        }
        else if (grabbingStarted) {
            this.releaseInProgress = false;
            this.pressPulseInProgress = false;
            this.setIntent('grab-start', true);
        }
        else if (grabbingEnded) {
            this.releaseInProgress = true;
            this.pressPulseInProgress = false;
            this.setIntent('grab-release', true);
        }
        else if (state.grabbing) {
            if (!this.releaseInProgress)
                this.setIntent('grab-hold');
        }
        else if (pressedStarted && this.hasClip(this.clipMap.press)) {
            this.pressPulseInProgress = true;
            this.setIntent('press', true);
        }
        else if (!this.releaseInProgress && !this.pressPulseInProgress) {
            this.setIntent(state.mode === 'hover' || state.hovering ? 'hover' : 'arrow');
        }
        this.wasPressed = state.pressed;
        this.wasGrabbing = state.grabbing;
    }
    update(deltaSeconds) {
        if (this.disposed || !this.enabled || !this.currentClip)
            return;
        const clip = this.currentClip;
        if (clip.frames.length === 0)
            return;
        const delta = Math.max(0, deltaSeconds);
        let frame = clip.frames[this.currentFrameIndex];
        this.frameAccumulatorSeconds += delta;
        while (this.frameAccumulatorSeconds >= frame.durationSeconds && frame.durationSeconds > EPSILON) {
            this.frameAccumulatorSeconds -= frame.durationSeconds;
            const advanced = this.advanceFrame();
            frame = this.currentClip?.frames[this.currentFrameIndex] ?? frame;
            if (!advanced)
                break;
        }
        if (this.uvAttributeNeedsUpdate) {
            this.applyFrameToGeometry(frame);
            this.uvAttributeNeedsUpdate = false;
        }
    }
    setAtlasTexture(texture, ownsTexture = false) {
        if (this.disposed)
            return;
        if (this.texture === texture)
            return;
        if (this.ownsTexture && this.texture && this.texture !== texture)
            this.texture.dispose();
        this.texture = texture;
        if (this.texture)
            this.configureTextureObject(this.texture, {});
        const mapTopologyChanged = !!this.material.map !== !!this.texture;
        this.material.map = this.texture;
        // Texture identity is a uniform/resource binding change. Only the
        // null <-> texture transition changes MeshBasicMaterial USE_MAP.
        if (mapTopologyChanged)
            this.material.needsUpdate = true;
        this.resolveTextureDimensions();
        this.uvAttributeNeedsUpdate = true;
        void ownsTexture;
    }
    configureClips(clips, layout) {
        if (this.disposed)
            return;
        if (layout)
            this.layout = mergeLayout(layout);
        this.rebuildClips(clips);
        this.reset(this.currentIntent);
    }
    dispose() {
        if (this.disposed)
            return;
        this.group.removeFromParent();
        this.plane.geometry.dispose();
        disposeObjectMaterial(this.plane.material);
        if (this.ownsTexture && this.texture)
            this.texture.dispose();
        this.clips.clear();
        this.texture = null;
        this.currentClip = null;
        this.currentClipName = null;
        this.disposed = true;
    }
    configureTexture(options) {
        if (!this.texture && this.textureUrl) {
            this.texture = this.textureLoader.load(this.textureUrl);
        }
        if (this.texture) {
            this.configureTextureObject(this.texture, options);
            this.resolveTextureDimensions();
        }
    }
    configureTextureObject(texture, options) {
        texture.name = texture.name || this.textureUrl || 'XRRetroMouseAtlasTexture';
        texture.colorSpace = options.colorSpace ?? THREE.SRGBColorSpace;
        texture.generateMipmaps = options.mipmaps ?? false;
        texture.minFilter = options.smoothing === false ? THREE.NearestFilter : THREE.LinearFilter;
        texture.magFilter = options.smoothing === false ? THREE.NearestFilter : THREE.LinearFilter;
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.flipY = false;
        texture.premultiplyAlpha = options.premultiplyAlpha ?? false;
        texture.anisotropy = Math.max(texture.anisotropy ?? 1, options.anisotropy ?? 4);
        texture.needsUpdate = true;
    }
    rebuildClips(source) {
        this.clips.clear();
        for (const [name, definition] of Object.entries(source)) {
            const clip = this.resolveClip(name, definition);
            if (clip.frames.length > 0)
                this.clips.set(name, clip);
        }
        if (!this.clips.has(this.clipMap.arrow)) {
            const fallbackFrame = this.resolveFrame(0, 0, undefined);
            this.clips.set(this.clipMap.arrow, {
                name: this.clipMap.arrow,
                frames: [fallbackFrame],
                loop: true,
                pingPong: false,
                holdLast: true,
                next: null,
                interruptible: true,
                restartOnEnter: false,
            });
        }
    }
    resolveClip(name, definition) {
        const fpsDurationSeconds = definition.fps && definition.fps > 0 ? 1 / definition.fps : undefined;
        const baseDurationSeconds = Math.max(EPSILON, (definition.frameDurationMs !== undefined ? definition.frameDurationMs / 1000 : fpsDurationSeconds ?? this.defaultFrameDurationSeconds));
        const frames = definition.frames.map((frame, index) => this.resolveFrame(frame, index, baseDurationSeconds));
        if (definition.reverse)
            frames.reverse();
        return {
            name,
            frames,
            loop: definition.loop ?? false,
            pingPong: definition.pingPong ?? false,
            holdLast: definition.holdLast ?? !definition.loop,
            next: definition.next ?? null,
            interruptible: definition.interruptible ?? true,
            restartOnEnter: definition.restartOnEnter ?? false,
        };
    }
    resolveFrame(frame, ordinal, baseDurationSeconds) {
        const definition = this.normalizeFrameDefinition(frame);
        const numericIndex = definition.index ?? ordinal;
        const rectPx = definition.rectPx ?? this.rectForGridFrame(definition, numericIndex);
        const sizePx = definition.sizePx ?? { width: rectPx.width, height: rectPx.height };
        return {
            key: definition.id ?? String(numericIndex),
            rectPx,
            durationSeconds: Math.max(EPSILON, definition.durationMs !== undefined ? definition.durationMs / 1000 : baseDurationSeconds ?? this.defaultFrameDurationSeconds),
            sizePx: {
                width: safePositive(sizePx.width, this.defaultFrameSizePx.width),
                height: safePositive(sizePx.height, this.defaultFrameSizePx.height),
            },
            anchorPx: definition.anchorPx ?? this.defaultAnchorPx,
            opacity: clamp01(definition.opacity ?? 1),
            scale: Math.max(0.001, definition.scale ?? 1),
        };
    }
    normalizeFrameDefinition(frame) {
        if (typeof frame === 'number')
            return { index: frame };
        if (typeof frame === 'string') {
            const named = this.frameDefinitions[frame];
            return named ? { ...named, id: named.id ?? frame } : { id: frame, index: Number.parseInt(frame, 10) || 0 };
        }
        return frame;
    }
    rectForGridFrame(definition, index) {
        const col = Math.max(0, definition.col ?? index % this.layout.columns);
        const row = Math.max(0, definition.row ?? Math.floor(index / this.layout.columns));
        const width = safePositive(definition.sizePx?.width, this.layout.frameWidthPx);
        const height = safePositive(definition.sizePx?.height, this.layout.frameHeightPx);
        return {
            x: this.layout.paddingPx + col * (this.layout.frameWidthPx + this.layout.spacingPx),
            y: this.layout.paddingPx + row * (this.layout.frameHeightPx + this.layout.spacingPx),
            width,
            height,
        };
    }
    setIntent(intent, forceRestart = false) {
        if (this.currentIntent === intent && !forceRestart)
            return;
        this.currentIntent = intent;
        this.setClip(this.clipForIntent(intent), forceRestart);
    }
    clipForIntent(intent) {
        switch (intent) {
            case 'hover': return this.hasClip(this.clipMap.hover) ? this.clipMap.hover : this.clipMap.arrow;
            case 'press': return this.hasClip(this.clipMap.press) ? this.clipMap.press : this.clipMap.hover;
            case 'grab-start': return this.hasClip(this.clipMap.grabForward) ? this.clipMap.grabForward : this.clipMap.grabHold;
            case 'grab-hold': return this.hasClip(this.clipMap.grabHold) ? this.clipMap.grabHold : this.clipMap.grabForward;
            case 'grab-release': return this.hasClip(this.clipMap.release) ? this.clipMap.release : this.clipMap.hover;
            case 'disabled': return this.hasClip(this.clipMap.disabled) ? this.clipMap.disabled : this.clipMap.arrow;
            case 'arrow':
            default: return this.clipMap.arrow;
        }
    }
    setClip(name, forceRestart = false) {
        const nextClip = this.clips.get(name) ?? this.clips.get(this.clipMap.arrow) ?? null;
        if (!nextClip)
            return;
        const currentCanContinue = this.currentClip && this.currentClipName === nextClip.name && !forceRestart;
        if (currentCanContinue && !nextClip.restartOnEnter)
            return;
        if (this.currentClip && !this.currentClip.interruptible && !forceRestart)
            return;
        this.currentClip = nextClip;
        this.currentClipName = nextClip.name;
        this.currentFrameIndex = 0;
        this.direction = 1;
        this.frameAccumulatorSeconds = 0;
        this.uvAttributeNeedsUpdate = true;
    }
    advanceFrame() {
        if (!this.currentClip)
            return false;
        const clip = this.currentClip;
        const lastIndex = clip.frames.length - 1;
        if (lastIndex <= 0) {
            this.finishClipIfNeeded(clip);
            return false;
        }
        if (clip.pingPong) {
            this.currentFrameIndex += this.direction;
            if (this.currentFrameIndex >= lastIndex) {
                this.currentFrameIndex = lastIndex;
                this.direction = -1;
            }
            else if (this.currentFrameIndex <= 0) {
                this.currentFrameIndex = 0;
                this.direction = 1;
                if (!clip.loop)
                    this.finishClipIfNeeded(clip);
            }
            this.uvAttributeNeedsUpdate = true;
            return true;
        }
        this.currentFrameIndex += 1;
        if (this.currentFrameIndex <= lastIndex) {
            this.uvAttributeNeedsUpdate = true;
            return true;
        }
        if (clip.loop) {
            this.currentFrameIndex = 0;
            this.uvAttributeNeedsUpdate = true;
            return true;
        }
        this.currentFrameIndex = clip.holdLast ? lastIndex : 0;
        this.finishClipIfNeeded(clip);
        this.uvAttributeNeedsUpdate = true;
        return false;
    }
    finishClipIfNeeded(clip) {
        const finishedIntent = this.currentIntent;
        if (clip.next && this.hasClip(clip.next)) {
            this.setClip(clip.next, true);
            return;
        }
        if (finishedIntent === 'grab-start') {
            this.setIntent('grab-hold', true);
            return;
        }
        if (finishedIntent === 'grab-release') {
            this.releaseInProgress = false;
            this.setIntent('hover', true);
            return;
        }
        if (finishedIntent === 'press') {
            this.pressPulseInProgress = false;
            this.setIntent(this.wasGrabbing ? 'grab-hold' : 'hover', true);
        }
    }
    applyFrameToGeometry(frame) {
        this.resolveTextureDimensions();
        const tw = Math.max(1, this.lastResolvedTextureWidth);
        const th = Math.max(1, this.lastResolvedTextureHeight);
        const rect = frame.rectPx;
        const u0 = rect.x / tw;
        const u1 = (rect.x + rect.width) / tw;
        const topY = this.layout.origin === 'top-left' ? rect.y : th - rect.y - rect.height;
        const vTop = 1 - topY / th;
        const vBottom = 1 - (topY + rect.height) / th;
        const uv = this.plane.geometry.getAttribute('uv');
        uv.setXY(0, u0, vTop);
        uv.setXY(1, u1, vTop);
        uv.setXY(2, u0, vBottom);
        uv.setXY(3, u1, vBottom);
        uv.needsUpdate = true;
        const aspect = frame.sizePx.height > EPSILON ? frame.sizePx.width / frame.sizePx.height : 1;
        const height = this.worldSize * frame.scale;
        const width = height * aspect;
        this.plane.scale.set(width, height, 1);
        const unitsPerPxY = height / Math.max(1, frame.sizePx.height);
        const unitsPerPxX = width / Math.max(1, frame.sizePx.width);
        this.plane.position.set(-frame.anchorPx.x * unitsPerPxX, -frame.anchorPx.y * unitsPerPxY, 0.001);
        this.material.opacity = this.baseOpacity * frame.opacity;
    }
    resolveTextureDimensions() {
        const image = this.texture?.image;
        const width = image?.width ?? image?.naturalWidth ?? this.layout.textureWidthPx;
        const height = image?.height ?? image?.naturalHeight ?? this.layout.textureHeightPx;
        this.lastResolvedTextureWidth = safePositive(width, this.layout.textureWidthPx);
        this.lastResolvedTextureHeight = safePositive(height, this.layout.textureHeightPx);
    }
    hasClip(name) {
        return !!name && this.clips.has(name);
    }
}
