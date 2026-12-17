export const XR_SECTION_DIRTY = Object.freeze({
    None: 0,
    Layout: 1 << 0,
    Interaction: 1 << 1,
    Text: 1 << 2,
    Material: 1 << 3,
    Media: 1 << 4,
    Scroll: 1 << 5,
});
const PROJECT_SUBSECTION_ALIASES = Object.freeze({
    unity: 'projects-subsection-unity',
    ux: 'projects-subsection-ux',
    curriculum: 'projects-subsection-curriculum',
    'instructional-design': 'projects-subsection-curriculum',
    'instructional_design': 'projects-subsection-curriculum',
    '3d-modeling': 'projects-subsection-3d-modeling',
    '3d_modeling': 'projects-subsection-3d-modeling',
    modeling: 'projects-subsection-3d-modeling',
});
const CARD_COUNTS = Object.freeze({
    home: 5,
    about: 4,
    projects: 10,
    skills: 4,
    contact: 4,
    settings: 4,
    'projects-subsection-unity': 4,
    'projects-subsection-ux': 4,
    'projects-subsection-curriculum': 4,
    'projects-subsection-3d-modeling': 4,
});
// PASS69.218 — immutable route descriptors and capability objects are reused
// across router.onChange/router.onPathChange, presenter synchronization, and
// diagnostics. The cache contains only frozen, route-derived data; no live
// scene objects, textures, interaction targets, or presenter instances.
const CAPABILITIES_CACHE = new Map();
const DESCRIPTOR_CACHE = new Map();
let descriptorCacheHits = 0;
let descriptorCacheMisses = 0;
function nowMs() {
    try {
        return performance.now();
    }
    catch {
        return Date.now();
    }
}
function normalizeToken(value) {
    return String(value ?? '')
        .trim()
        .toLowerCase()
        .replace(/^#\/?/, '')
        .replace(/^\/+/, '')
        .replace(/\/+$/, '');
}
function freezeCapabilities(value) {
    return Object.freeze({ ...value });
}
function capabilitiesFor(sectionKey) {
    const cached = CAPABILITIES_CACHE.get(sectionKey);
    if (cached)
        return cached;
    const projects = sectionKey === 'projects' || sectionKey.startsWith('projects-subsection-');
    const value = projects
        ? freezeCapabilities({ cards: true, media: true, typing: true, folder: true, scrolling: false, environmentPanel: false })
        : sectionKey === 'settings'
            ? freezeCapabilities({ cards: true, media: false, typing: true, folder: false, scrolling: true, environmentPanel: true })
            : freezeCapabilities({ cards: true, media: false, typing: true, folder: false, scrolling: false, environmentPanel: false });
    CAPABILITIES_CACHE.set(sectionKey, value);
    return value;
}
function dirtyMaskFor(capabilities) {
    let mask = XR_SECTION_DIRTY.Layout | XR_SECTION_DIRTY.Interaction | XR_SECTION_DIRTY.Material;
    if (capabilities.typing)
        mask |= XR_SECTION_DIRTY.Text;
    if (capabilities.media)
        mask |= XR_SECTION_DIRTY.Media;
    if (capabilities.scrolling)
        mask |= XR_SECTION_DIRTY.Scroll;
    return mask;
}
export function transitionDirtyMaskFor(previous, next) {
    if (!previous)
        return next.entryDirtyMask;
    if (previous.signature === next.signature)
        return XR_SECTION_DIRTY.None;
    // Layout, interaction, and text are section-bound and always change across
    // a real route signature boundary. Material refresh remains conservative
    // whenever the authored asset changes. Media/scroll are the union of the
    // outgoing and incoming capabilities so cleanup is never skipped.
    let mask = XR_SECTION_DIRTY.Layout | XR_SECTION_DIRTY.Interaction | XR_SECTION_DIRTY.Text;
    if (previous.authoredAssetKey !== next.authoredAssetKey)
        mask |= XR_SECTION_DIRTY.Material;
    if (previous.capabilities.media || next.capabilities.media)
        mask |= XR_SECTION_DIRTY.Media;
    if (previous.capabilities.scrolling || next.capabilities.scrolling)
        mask |= XR_SECTION_DIRTY.Scroll;
    return mask;
}
export function describeXRSectionRoute(path, route, params = {}) {
    const normalizedPath = normalizeToken(path) || route;
    const normalizedSubdir = normalizeToken(params.subdir ?? normalizedPath.split('/')[1] ?? '');
    const subsection = route === 'projects' ? PROJECT_SUBSECTION_ALIASES[normalizedSubdir] ?? null : null;
    const sectionKey = (subsection ?? route);
    const resolvedPath = subsection ? `projects/${normalizedSubdir}` : route;
    const signature = `${resolvedPath}|${sectionKey}`;
    const cached = DESCRIPTOR_CACHE.get(signature);
    if (cached) {
        descriptorCacheHits += 1;
        return cached;
    }
    descriptorCacheMisses += 1;
    const capabilities = capabilitiesFor(sectionKey);
    const descriptor = {
        signature,
        path: resolvedPath,
        route,
        sectionKey,
        parentPath: subsection ? 'projects' : null,
        subsectionKey: subsection ? normalizedSubdir : null,
        authoredAssetKey: sectionKey,
        interactionDomain: `xr-section:${sectionKey}`,
        cardCount: CARD_COUNTS[sectionKey] ?? 0,
        isProjectsDomain: sectionKey === 'projects' || sectionKey.startsWith('projects-subsection-'),
        capabilities,
        entryDirtyMask: dirtyMaskFor(capabilities),
    };
    const frozen = Object.freeze(descriptor);
    DESCRIPTOR_CACHE.set(signature, frozen);
    return frozen;
}
function dirtyDomainNames(mask) {
    const out = [];
    if (mask & XR_SECTION_DIRTY.Layout)
        out.push('layout');
    if (mask & XR_SECTION_DIRTY.Interaction)
        out.push('interaction');
    if (mask & XR_SECTION_DIRTY.Text)
        out.push('text');
    if (mask & XR_SECTION_DIRTY.Material)
        out.push('material');
    if (mask & XR_SECTION_DIRTY.Media)
        out.push('media');
    if (mask & XR_SECTION_DIRTY.Scroll)
        out.push('scroll');
    return out;
}
export class XRSectionNavigationAuthority {
    activeDescriptor = null;
    previousDescriptor = null;
    preparedDescriptor = null;
    revision = 0;
    dirtyMask = XR_SECTION_DIRTY.None;
    dirtyReasons = new Set();
    runtimes = new Map();
    markers = [];
    commitStartedAt = -Infinity;
    duplicateCommitCount = 0;
    lifecycleDispatchCount = 0;
    instanceReferenceIndexCount = 0;
    instanceReferenceNodeCount = 0;
    lastShutdownVerification = null;
    prepare(descriptor, reason) {
        if (this.preparedDescriptor?.signature === descriptor.signature)
            return false;
        this.preparedDescriptor = descriptor;
        const runtime = this.runtimeFor(descriptor.sectionKey);
        if (runtime.phase !== 'active')
            runtime.phase = 'prepared';
        runtime.prepareCount += 1;
        runtime.lastReason = reason;
        runtime.lastChangedAt = nowMs();
        this.dispatchLifecycle(descriptor, 'prepared', reason);
        return true;
    }
    commit(descriptor, reason) {
        if (this.activeDescriptor?.signature === descriptor.signature) {
            this.duplicateCommitCount += 1;
            return false;
        }
        this.prepare(descriptor, `${reason}:prepare`);
        const timestamp = nowMs();
        this.commitStartedAt = timestamp;
        const prior = this.activeDescriptor;
        if (prior)
            this.deactivate(prior, `${reason}:deactivate-previous`);
        this.previousDescriptor = prior;
        this.activeDescriptor = descriptor;
        this.preparedDescriptor = null;
        this.revision += 1;
        const runtime = this.runtimeFor(descriptor.sectionKey);
        runtime.phase = 'active';
        runtime.activateCount += 1;
        runtime.lastReason = reason;
        runtime.lastChangedAt = timestamp;
        this.markDirty(transitionDirtyMaskFor(prior, descriptor), `${reason}:transition-entry`);
        this.dispatchLifecycle(descriptor, 'active', reason);
        this.noteMarker('route-commit', reason, timestamp);
        return true;
    }
    deactivate(descriptor, reason) {
        const runtime = this.runtimeFor(descriptor.sectionKey);
        if (runtime.phase === 'inactive' || runtime.phase === 'disposed')
            return false;
        runtime.phase = 'deactivating';
        runtime.deactivateCount += 1;
        runtime.lastReason = reason;
        runtime.lastChangedAt = nowMs();
        this.dispatchLifecycle(descriptor, 'deactivating', reason);
        runtime.phase = 'inactive';
        return true;
    }
    disposeSection(sectionKey, reason) {
        const runtime = this.runtimeFor(sectionKey);
        if (runtime.phase === 'disposed')
            return false;
        runtime.phase = 'disposed';
        runtime.disposeCount += 1;
        runtime.lastReason = reason;
        runtime.lastChangedAt = nowMs();
        const descriptor = this.activeDescriptor?.sectionKey === sectionKey
            ? this.activeDescriptor
            : this.previousDescriptor?.sectionKey === sectionKey
                ? this.previousDescriptor
                : null;
        if (descriptor)
            this.dispatchLifecycle(descriptor, 'disposed', reason);
        return true;
    }
    markDirty(mask, reason) {
        if (!Number.isFinite(mask) || mask === XR_SECTION_DIRTY.None)
            return;
        this.dirtyMask |= mask;
        if (reason)
            this.dirtyReasons.add(reason);
    }
    consumeDirtyMask(mask = this.dirtyMask) {
        const consumed = this.dirtyMask & mask;
        this.dirtyMask &= ~mask;
        if (this.dirtyMask === XR_SECTION_DIRTY.None)
            this.dirtyReasons.clear();
        return consumed;
    }
    getDirtyMask() {
        return this.dirtyMask;
    }
    getActiveDescriptor() {
        return this.activeDescriptor;
    }
    noteMarker(name, reason, timestampMs = nowMs()) {
        const descriptor = this.activeDescriptor ?? this.preparedDescriptor;
        if (!descriptor)
            return;
        const elapsed = Number.isFinite(this.commitStartedAt) ? Math.max(0, timestampMs - this.commitStartedAt) : null;
        this.markers.push({
            name,
            descriptorSignature: descriptor.signature,
            timestampMs,
            elapsedFromCommitMs: elapsed,
            reason,
        });
        if (this.markers.length > 96)
            this.markers.splice(0, this.markers.length - 96);
    }
    noteInstanceReferenceIndex(sectionKey, owner, nodeCount, reason) {
        this.instanceReferenceIndexCount += 1;
        this.instanceReferenceNodeCount += Math.max(0, Math.round(Number(nodeCount) || 0));
        this.noteMarker('instance-reference-index', `${sectionKey}:${owner}:${reason}`);
    }
    noteShutdownVerification(report) {
        this.lastShutdownVerification = Object.freeze({ ...report, timestampMs: nowMs() });
    }
    getDiagnostics() {
        const runtimes = {};
        for (const [key, runtime] of this.runtimes)
            runtimes[key] = { ...runtime };
        return {
            pass: '69.218',
            architecture: 'cached-immutable-route-descriptor-idempotent-section-lifecycle-transition-dirty-domain-authority',
            constraints: Object.freeze({
                prewarmingAdded: false,
                cancellableNavigationAdded: true,
                visitedSectionRetentionAdded: false,
                partialActivationAdded: false,
                crossInstanceNodePathCacheAdded: false,
            }),
            revision: this.revision,
            activeDescriptor: this.activeDescriptor,
            previousDescriptor: this.previousDescriptor,
            preparedDescriptor: this.preparedDescriptor,
            dirtyMask: this.dirtyMask,
            dirtyDomains: dirtyDomainNames(this.dirtyMask),
            dirtyReasons: Array.from(this.dirtyReasons),
            duplicateCommitCount: this.duplicateCommitCount,
            descriptorCache: {
                entries: DESCRIPTOR_CACHE.size,
                capabilityEntries: CAPABILITIES_CACHE.size,
                hits: descriptorCacheHits,
                misses: descriptorCacheMisses,
            },
            lifecycleDispatchCount: this.lifecycleDispatchCount,
            instanceReferenceIndexCount: this.instanceReferenceIndexCount,
            instanceReferenceNodeCount: this.instanceReferenceNodeCount,
            lastShutdownVerification: this.lastShutdownVerification,
            runtimes,
            recentMarkers: this.markers.slice(-32),
        };
    }
    runtimeFor(sectionKey) {
        let runtime = this.runtimes.get(sectionKey);
        if (!runtime) {
            runtime = {
                phase: 'inactive',
                prepareCount: 0,
                activateCount: 0,
                deactivateCount: 0,
                disposeCount: 0,
                lastReason: 'never',
                lastChangedAt: -Infinity,
            };
            this.runtimes.set(sectionKey, runtime);
        }
        return runtime;
    }
    dispatchLifecycle(descriptor, phase, reason) {
        this.lifecycleDispatchCount += 1;
        const detail = Object.freeze({
            descriptor,
            previousDescriptor: this.previousDescriptor,
            phase,
            reason,
            revision: this.revision,
            timestampMs: nowMs(),
        });
        try {
            window.dispatchEvent(new CustomEvent('jamos:xr-section-lifecycle', { detail }));
        }
        catch { }
    }
}
export const sharedXRSectionNavigationAuthority = new XRSectionNavigationAuthority();
