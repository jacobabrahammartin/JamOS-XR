import * as THREE from 'three';
import { sharedXRMeshTypefaceGlyphCache } from '../text/XRMeshTypefaceGlyphCache.js';
const GENERATED_TYPING_INTERVAL_MS = 18;
const HOVER_CONVEYOR_STEP_MS = 145;
const HOVER_CONVEYOR_END_PAUSE_MS = 720;
const HOVER_CONVEYOR_START_PAUSE_MS = 420;
const BASE_TRACKING = 0.12;
const BASE_ADVANCE = BASE_TRACKING * 1.85;
const SPACE_ADVANCE = BASE_TRACKING * 2.2;
const MIN_VISIBLE_CHARACTER_SLOTS = 5;
const MAX_VISIBLE_CHARACTER_SLOTS = 22;
const MASK_WIDTH_RATIO = 0.48;
const MASK_HEIGHT_RATIO = 1.5;
const MASK_RENDER_ORDER = 20990;
function waitMs(delayMs) {
    return new Promise((resolve) => setTimeout(resolve, Math.max(0, delayMs)));
}
function normalizeXRPlaylistDisplayText(value) {
    return String(value ?? '')
        .normalize('NFKC')
        .replace(/[\u2010-\u2015]/g, '-')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201c\u201d]/g, '"')
        .replace(/\s+/g, ' ')
        .trim();
}
export function createXRPlaylistTitleFingerprint(songId, displayTitle) {
    return `${String(songId || '').trim()}::${normalizeXRPlaylistDisplayText(displayTitle)}`;
}
function cloneGlyphPrototype(prototype) {
    const root = prototype.clone(true);
    const materials = [];
    root.traverse((object) => {
        const mesh = object;
        const current = mesh.material;
        if (!current)
            return;
        const cloned = Array.isArray(current)
            ? current.map((material) => material.clone())
            : current.clone();
        mesh.material = cloned;
        const owned = Array.isArray(cloned) ? cloned : [cloned];
        for (const material of owned) {
            const opacity = Number(material.opacity);
            materials.push({ material, baseOpacity: Number.isFinite(opacity) ? opacity : 1 });
            material.userData = {
                ...(material.userData ?? {}),
                jamosXRPlaylistGeneratedTitleMaterialOwner: 'XRPlaylistGeneratedTitleAuthority',
            };
        }
        object.userData = {
            ...(object.userData ?? {}),
            jamosXRPlaylistGeneratedTitleGlyph: true,
        };
    });
    return { root, materials };
}
function makeSideMask(name, x, width, height) {
    const material = new THREE.MeshBasicMaterial({
        color: 0x07121d,
        transparent: true,
        opacity: 0.62,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
    });
    material.userData.jamosXRPlaylistTitleClipMask = true;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    mesh.name = name;
    mesh.position.set(x, 0, 0.0025);
    mesh.renderOrder = MASK_RENDER_ORDER;
    mesh.frustumCulled = false;
    mesh.userData.jamosXRPlaylistTitleClipMask = true;
    mesh.userData.jamosXRHoverGlowExclude = true;
    mesh.userData.ignoreXRRaycast = true;
    mesh.userData.jamosXRInputActive = false;
    return mesh;
}
class GeneratedTitlePresentationBuilder {
    songId;
    displayTitle;
    fingerprint;
    metrics;
    root = new THREE.Group();
    contentRoot = new THREE.Group();
    maskRoot = new THREE.Group();
    characters = [];
    ownedMaterials = [];
    hoverTimer = null;
    hoverWanted = false;
    disposed = false;
    overflow = false;
    visibleSlots = 0;
    maxWindowStart = 0;
    windowStart = 0;
    direction = 1;
    scale = 1;
    constructor(songId, displayTitle, fingerprint, metrics) {
        this.songId = songId;
        this.displayTitle = displayTitle;
        this.fingerprint = fingerprint;
        this.metrics = metrics;
        this.root.name = `XRPlaylistGeneratedTitle_${songId}`;
        this.root.visible = false;
        this.root.frustumCulled = false;
        this.root.userData = {
            jamosXRPlaylistGeneratedTitle: true,
            jamosXRPlaylistSongId: songId,
            jamosXRPlaylistTitleFingerprint: fingerprint,
            jamosXRPlaylistTypingPolicy: 'hidden-serial-once-per-runtime',
            jamosXRPlaylistLongTitlePolicy: 'hover-character-slot-conveyor-no-frame-loop',
        };
        this.contentRoot.name = `${this.root.name}_Content`;
        this.maskRoot.name = `${this.root.name}_SideMasks`;
        this.maskRoot.visible = false;
        this.maskRoot.userData.jamosXRHoverGlowExclude = true;
        this.maskRoot.userData.ignoreXRRaycast = true;
        this.root.add(this.contentRoot, this.maskRoot);
    }
    async build() {
        const text = normalizeXRPlaylistDisplayText(this.displayTitle) || 'UNTITLED';
        for (const char of text) {
            if (this.disposed)
                return null;
            if (char === ' ') {
                this.characters.push({ char, object: null });
                await waitMs(GENERATED_TYPING_INTERVAL_MS);
                continue;
            }
            const prototype = await sharedXRMeshTypefaceGlyphCache.loadGlyph(char);
            if (this.disposed)
                return null;
            if (!prototype) {
                this.characters.push({ char, object: null });
                await waitMs(GENERATED_TYPING_INTERVAL_MS);
                continue;
            }
            const clone = cloneGlyphPrototype(prototype);
            clone.root.name = `${this.root.name}_Character_${this.characters.length}_${char}`;
            clone.root.frustumCulled = true;
            this.characters.push({ char, object: clone.root });
            this.ownedMaterials.push(...clone.materials);
            this.contentRoot.add(clone.root);
            await waitMs(GENERATED_TYPING_INTERVAL_MS);
        }
        if (this.disposed)
            return null;
        this.finishLayout();
        return Object.freeze({
            root: this.root,
            songId: this.songId,
            displayTitle: this.displayTitle,
            fingerprint: this.fingerprint,
            overflow: this.overflow,
            opacityMaterials: this.ownedMaterials,
            setHovered: (hovered) => this.setHovered(hovered),
            resetConveyor: () => this.resetConveyor(),
            dispose: () => this.dispose(),
        });
    }
    finishLayout() {
        let cursor = 0;
        for (const character of this.characters) {
            if (character.object)
                character.object.position.x = cursor;
            cursor += character.char === ' ' ? SPACE_ADVANCE : BASE_ADVANCE;
        }
        const box = new THREE.Box3().setFromObject(this.contentRoot);
        const size = box.getSize(new THREE.Vector3());
        const naturalHeight = Math.max(0.0001, size.y);
        this.scale = Math.max(0.0001, Number(this.metrics.targetHeight) || 0.045) / naturalHeight;
        this.contentRoot.scale.setScalar(this.scale);
        const scaledAdvance = BASE_ADVANCE * this.scale;
        const maxWidth = Math.max(scaledAdvance * MIN_VISIBLE_CHARACTER_SLOTS, Number(this.metrics.maxWidth) || 0.4);
        this.visibleSlots = THREE.MathUtils.clamp(Math.floor(maxWidth / Math.max(0.0001, scaledAdvance)), MIN_VISIBLE_CHARACTER_SLOTS, MAX_VISIBLE_CHARACTER_SLOTS);
        this.overflow = this.characters.length > this.visibleSlots;
        this.maxWindowStart = Math.max(0, this.characters.length - this.visibleSlots);
        if (this.overflow) {
            const maskWidth = Math.max(0.004, Number(this.metrics.targetHeight) * MASK_WIDTH_RATIO);
            const maskHeight = Math.max(0.01, Number(this.metrics.targetHeight) * MASK_HEIGHT_RATIO);
            const halfWidth = maxWidth * 0.5;
            this.maskRoot.add(makeSideMask(`${this.root.name}_LeftClipMask`, -halfWidth + maskWidth * 0.25, maskWidth, maskHeight), makeSideMask(`${this.root.name}_RightClipMask`, halfWidth - maskWidth * 0.25, maskWidth, maskHeight));
            this.maskRoot.visible = true;
            this.applyWindow(0);
        }
        else {
            const scaledWidth = Math.max(0, cursor - BASE_ADVANCE) * this.scale;
            this.contentRoot.position.x = -scaledWidth * 0.5;
            for (const character of this.characters) {
                if (character.object)
                    character.object.visible = true;
            }
        }
        this.root.userData.jamosXRPlaylistGeneratedTitleOverflow = this.overflow;
        this.root.userData.jamosXRPlaylistGeneratedTitleCharacterCount = this.characters.length;
        this.root.userData.jamosXRPlaylistGeneratedTitleVisibleSlots = this.visibleSlots;
        this.root.userData.jamosXRPlaylistGeneratedTitleCompleted = true;
    }
    applyWindow(start) {
        this.windowStart = THREE.MathUtils.clamp(Math.trunc(start), 0, this.maxWindowStart);
        const scaledAdvance = BASE_ADVANCE * this.scale;
        const centerOffset = ((this.visibleSlots - 1) * scaledAdvance) * 0.5;
        for (let index = 0; index < this.characters.length; index += 1) {
            const character = this.characters[index];
            if (!character.object)
                continue;
            const slotIndex = index - this.windowStart;
            const visible = slotIndex >= 0 && slotIndex < this.visibleSlots;
            character.object.visible = visible;
            if (visible)
                character.object.position.x = (slotIndex * scaledAdvance - centerOffset) / this.scale;
        }
        this.contentRoot.position.x = 0;
        this.root.userData.jamosXRPlaylistTitleConveyorWindowStart = this.windowStart;
    }
    setHovered(hovered) {
        this.hoverWanted = !!hovered;
        this.clearHoverTimer();
        if (!this.overflow)
            return;
        if (!this.hoverWanted) {
            this.direction = 1;
            this.applyWindow(0);
            return;
        }
        this.scheduleStep(HOVER_CONVEYOR_START_PAUSE_MS);
    }
    scheduleStep(delayMs) {
        this.clearHoverTimer();
        if (!this.hoverWanted || this.disposed || !this.overflow)
            return;
        this.hoverTimer = setTimeout(() => this.stepConveyor(), Math.max(0, delayMs));
    }
    stepConveyor() {
        this.hoverTimer = null;
        if (!this.hoverWanted || this.disposed || !this.overflow)
            return;
        const next = this.windowStart + this.direction;
        const reachedEnd = next >= this.maxWindowStart;
        const reachedStart = next <= 0;
        this.applyWindow(next);
        if (reachedEnd)
            this.direction = -1;
        if (reachedStart)
            this.direction = 1;
        this.scheduleStep(reachedEnd || reachedStart ? HOVER_CONVEYOR_END_PAUSE_MS : HOVER_CONVEYOR_STEP_MS);
    }
    clearHoverTimer() {
        if (this.hoverTimer == null)
            return;
        clearTimeout(this.hoverTimer);
        this.hoverTimer = null;
    }
    resetConveyor() {
        this.hoverWanted = false;
        this.clearHoverTimer();
        this.direction = 1;
        if (this.overflow)
            this.applyWindow(0);
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.clearHoverTimer();
        this.root.removeFromParent();
        for (const entry of this.ownedMaterials) {
            try {
                entry.material.dispose();
            }
            catch { }
        }
        this.ownedMaterials.length = 0;
        for (const mask of this.maskRoot.children) {
            const mesh = mask;
            try {
                mesh.geometry?.dispose?.();
            }
            catch { }
            try {
                mesh.material?.dispose?.();
            }
            catch { }
        }
        this.maskRoot.clear();
        this.contentRoot.clear();
    }
}
export class XRPlaylistGeneratedTitleAuthority {
    stagingRoot = new THREE.Group();
    completed = new Map();
    pending = new Map();
    queue = [];
    processing = false;
    disposed = false;
    completionListener = null;
    constructor() {
        this.stagingRoot.name = 'XRPlaylistGeneratedTitleHiddenTypingStagingRoot';
        this.stagingRoot.visible = false;
        this.stagingRoot.frustumCulled = false;
        this.stagingRoot.userData = {
            jamosXRPlaylistGeneratedTitleStaging: true,
            jamosXRPlaylistTitleTypingPolicy: 'one-hidden-title-at-a-time-no-render-loop',
        };
    }
    setCompletionListener(listener) {
        this.completionListener = listener;
    }
    get(songId, displayTitle) {
        return this.completed.get(createXRPlaylistTitleFingerprint(songId, displayTitle)) ?? null;
    }
    request(songId, displayTitle, metrics) {
        const fingerprint = createXRPlaylistTitleFingerprint(songId, displayTitle);
        const ready = this.completed.get(fingerprint);
        if (ready)
            return Promise.resolve(ready);
        const existing = this.pending.get(fingerprint);
        if (existing)
            return existing;
        const promise = new Promise((resolve) => {
            this.queue.push({ songId, displayTitle, fingerprint, metrics, resolve });
            this.drainQueue();
        }).finally(() => this.pending.delete(fingerprint));
        this.pending.set(fingerprint, promise);
        return promise;
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        for (const job of this.queue.splice(0))
            job.resolve(null);
        for (const presentation of this.completed.values())
            presentation.dispose();
        this.completed.clear();
        this.pending.clear();
        this.completionListener = null;
        this.stagingRoot.removeFromParent();
        this.stagingRoot.clear();
    }
    getReport() {
        return {
            authority: 'XRPlaylistGeneratedTitleAuthority',
            completedCount: this.completed.size,
            pendingCount: this.pending.size,
            queueDepth: this.queue.length,
            processing: this.processing,
            policy: 'catalog-driven-hidden-serial-typing-once-per-runtime',
            longTitlePolicy: 'hover-character-slot-conveyor-with-side-masks',
            renderLoopWork: false,
        };
    }
    drainQueue() {
        if (this.processing || this.disposed)
            return;
        this.processing = true;
        void this.processQueue().finally(() => {
            this.processing = false;
            if (this.queue.length && !this.disposed)
                this.drainQueue();
        });
    }
    async processQueue() {
        while (this.queue.length && !this.disposed) {
            const job = this.queue.shift();
            const builder = new GeneratedTitlePresentationBuilder(job.songId, job.displayTitle, job.fingerprint, job.metrics);
            this.stagingRoot.add(builder.root);
            const presentation = await builder.build();
            if (!presentation || this.disposed) {
                builder.root.removeFromParent();
                job.resolve(null);
                continue;
            }
            presentation.root.visible = false;
            this.completed.set(job.fingerprint, presentation);
            job.resolve(presentation);
            try {
                this.completionListener?.(presentation);
            }
            catch { }
        }
    }
}
