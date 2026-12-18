/* #region MP03 — Browser media source authority
 * Exact authored-path identity; never search by filename/title.
 * The verified snapshot is synchronous. A background catalog refresh admits
 * newly published Web/shared files without blocking rendering or fetching media.
 * This module is only consumed by the browser card and music transport.
 */
import { HOSTED_MEDIA_SNAPSHOT } from './JamOSHostedMediaSnapshot.js';

const SITE_BASE = new URL('../', import.meta.url);
const HOST_BASE = 'https://jacobabrahammartin.github.io/';
const CATALOG_URL = new URL('JAMosMediaPlayer/media-catalog.json', HOST_BASE).href;
const TARGETS = Object.freeze({ audio: 'JAMosMediaAudio', video: 'JAMosMediaVideo' });
const FORMATS = Object.freeze({ audio: 'mp3', video: 'mp4' });
const FILES = Object.freeze({ audio: 'track.mp3', video: 'video.mp4' });
const BY_PATH = new Map();
const BY_URL = new Map();
const FAILED = new Set();
const VIDEO_BINDINGS = new WeakMap();
const REPORT = { snapshotEntries: 0, activeEntries: 0, refresh: 'snapshot', remoteSelections: 0, localFallbacks: 0, localOnly: false };

function parsePath(input, base = SITE_BASE) {
    const raw = String(input ?? '').trim();
    if (!raw || /[?#\\]/.test(raw) || /%(?:2f|5c|00)/i.test(raw)) return null;
    let relative;
    try {
        if (/^[a-z][a-z\d+.-]*:/i.test(raw) || raw.startsWith('//')) {
            const u = new URL(raw, base);
            if (u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return null;
            relative = u.pathname.slice(base.pathname.length);
        } else {
            relative = raw.replace(/^\.\//, '').replace(/^\/+/, '');
            const prefix = base.pathname.replace(/^\/+/, '');
            if (prefix && relative.startsWith(prefix)) relative = relative.slice(prefix.length);
        }
        const parts = relative.split('/').map(decodeURIComponent);
        if (parts.some(p => !p || p === '.' || p === '..' || /[\\/\u0000]/.test(p))) return null;
        return parts.join('/');
    } catch { return null; }
}

function normalizeEntry(e) {
    const s = e?.source ?? (Array.isArray(e?.sources) && e.sources.length === 1 ? e.sources[0] : null);
    const kind = e?.kind;
    const scope = e?.scope;
    const localPath = parsePath(e?.localPath);
    if (!localPath || !['shared','web'].includes(scope) || !TARGETS[kind] ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e?.id ?? '') ||
        s?.target !== kind || s?.format !== FORMATS[kind] ||
        !Number.isSafeInteger(s?.bytes) || s.bytes <= 0 ||
        !/^[a-f0-9]{64}$/.test(s?.sha256 ?? '')) return null;
    // Only project videos and playlist media; system effects, art and proxies stay local.
    if (!(kind === 'audio' ? /^audio\/[^/]+\.mp3$/i : /^(?:videos\/[^/]+|projects_subdirs\/[^/]+\/\d+\/video)\.mp4$/i).test(localPath)) return null;
    const parts = String(s.path ?? '').split('/');
    if (parts.length !== 5 || parts[0] !== 'streams' || parts[1] !== kind ||
        parts[2] !== e.id || !/^[a-f0-9]{40,64}$/.test(parts[3]) ||
        parts[4] !== FILES[kind]) return null;
    const url = new URL(TARGETS[kind] + '/' + s.path, HOST_BASE).href;
    const local = new URL(localPath.split('/').map(encodeURIComponent).join('/'), SITE_BASE).href;
    return Object.freeze({ id: e.id, kind, scope, localPath, local, url });
}

function installEntries(entries) {
    const next = new Map();
    const ids = new Set();
    for (const entry of entries) {
        const route = normalizeEntry(entry);
        if (!route) continue;
        const key = route.kind + '\0' + route.localPath;
        if (next.has(key) || ids.has(route.id)) throw new Error('Duplicate hosted media identity');
        next.set(key, route);
        ids.add(route.id);
    }
    BY_PATH.clear();
    BY_URL.clear();
    for (const [key, route] of next) {
        BY_PATH.set(key, route);
        BY_URL.set(route.url, route);
    }
    REPORT.activeEntries = BY_PATH.size;
}
installEntries(HOSTED_MEDIA_SNAPSHOT);
REPORT.snapshotEntries = BY_PATH.size;

export function getWebHostedMediaRoute(input, kind) {
    const path = parsePath(input);
    const route = path ? BY_PATH.get(kind + '\0' + path) : BY_URL.get(String(input ?? ''));
    return route?.kind === kind ? route : null;
}

export function getWebMediaPreferredUrl(route) {
    if (!route) return null;
    if (REPORT.localOnly || FAILED.has(route.url)) return route.local;
    return route.url;
}

export function markWebHostedMediaFailed(route) {
    if (route && !FAILED.has(route.url)) {
        FAILED.add(route.url);
        REPORT.localFallbacks += 1;
    }
    return route?.local ?? null;
}

export function findWebHostedVideoRoute(input, candidates = []) {
    return getWebHostedMediaRoute(input, 'video') ??
        (Array.isArray(candidates) ? candidates.map(value => getWebHostedMediaRoute(value, 'video')).find(Boolean) : null) ?? null;
}

// Explicitly owned video elements only. The old CardRail fallback handles
// exhaustion; the binding never modifies authored CardItem metadata.
export function bindWebHostedVideo(element, route) {
    if (!route) return null;
    const source = getWebMediaPreferredUrl(route);
    const binding = { route, phase: source === route.url ? 'hosted' : 'local' };
    VIDEO_BINDINGS.set(element, binding);
    element.crossOrigin = 'anonymous';
    element.preload = 'metadata';
    element.src = source;
    if (binding.phase === 'hosted') REPORT.remoteSelections += 1;
    return binding;
}

export function recoverWebHostedVideo(element) {
    const binding = VIDEO_BINDINGS.get(element);
    if (!binding || binding.phase === 'exhausted') return false;
    if (binding.phase === 'local') {
        binding.phase = 'exhausted';
        return false;
    }
    const resume = !element.paused;
    const time = Number.isFinite(element.currentTime) ? element.currentTime : 0;
    binding.phase = 'local';
    element.src = markWebHostedMediaFailed(binding.route);
    if (time > 0) {
        const localSrc = binding.route.local;
        element.addEventListener('loadedmetadata', () => {
            if (VIDEO_BINDINGS.get(element) === binding && binding.phase === 'local' && element.src === localSrc) {
                try { element.currentTime = Math.min(time, element.duration || time); } catch {}
            }
        }, { once: true });
    }
    element.load();
    if (resume) void element.play().catch(() => {});
    return true;
}

export function hasActiveWebHostedVideoBinding(element) {
    const binding = element && VIDEO_BINDINGS.get(element);
    return !!binding && binding.phase !== 'exhausted';
}

export function releaseWebHostedVideo(element) {
    VIDEO_BINDINGS.delete(element);
}

let refreshPromise;
export function refreshWebHostedMediaCatalog() {
    if (REPORT.localOnly) return Promise.resolve(false);
    return refreshPromise ??= (async () => {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4500);
        try {
            const res = await fetch(CATALOG_URL, { cache: 'no-cache', credentials: 'omit', signal: ctrl.signal });
            if (!res.ok) throw new Error('Catalog HTTP ' + res.status);
            const data = await res.json();
            if (data.schemaVersion !== 1 || !Array.isArray(data.entries)) throw new Error('Unexpected catalog schema');
            // Do not discard an existing verified path merely because a refresh
            // is incomplete. A valid new revision can replace its own path.
            const merged = new Map(HOSTED_MEDIA_SNAPSHOT.map(e => [e.kind + '\0' + e.localPath, e]));
            for (const e of data.entries) {
                const route = normalizeEntry(e);
                if (route) merged.set(route.kind + '\0' + route.localPath, e);
            }
            installEntries([...merged.values()]);
            REPORT.refresh = 'live';
            return true;
        } catch {
            REPORT.refresh = 'snapshot-fallback';
            return false;
        } finally { clearTimeout(timer); }
    })();
}

if (typeof window !== 'undefined') {
    REPORT.localOnly = new URL(window.location.href).searchParams.get('media') === 'local';
    window.__JAMOS_WEB_HOSTED_MEDIA_REPORT__ = () => ({ ...REPORT, failedRevisions: FAILED.size, catalogUrl: CATALOG_URL });
}
/* #endregion */
