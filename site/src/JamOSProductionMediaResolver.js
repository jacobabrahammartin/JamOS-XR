/*──────────────────────────────────────────────────────────────────────────────
  JamOSProductionMediaResolver.ts — Pass 69.38.38

  Root-first deployed-media resolver for Jacob's Netlify workflow.
  The downloadable ZIP may intentionally omit heavy media, then the final dist
  root receives /audio, /videos, /boxart, /doc_icons, /system_sounds, etc.

  This resolver never scans directories. Static hosts usually do not expose
  directory indexes. It builds deterministic candidate URLs from known metadata,
  verifies them lazily with HEAD/Range GET, and caches the result.
──────────────────────────────────────────────────────────────────────────────*/
const EXISTS_CACHE = new Map();
const RESOLVE_CACHE = new Map();
const TTL_OK_MS = 10 * 60 * 1000;
const TTL_FAIL_MS = 30 * 1000;
const WARMED = new Set();
const REPORT = {
    resolveCalls: 0,
    verifyCalls: 0,
    verified: 0,
    missing: 0,
    warmRequests: 0,
    lastInput: null,
    lastKind: null,
    lastResolvedUrl: null,
    lastCandidates: [],
    lastFailedCandidates: [],
    lastWarmReason: null,
};
const KIND_ROOTS = {
    audio: ['audio', 'system_sounds', 'assets/xr/audio', 'assets/web/audio', 'media_proxy'],
    video: ['videos', 'video', 'assets/xr/media', 'assets/xr/videos', 'assets/web/media', 'media_proxy'],
    boxart: ['boxart', 'assets/xr/box-art', 'assets/xr/boxart', 'assets/web/boxart'],
    doc_icon: ['doc_icons', 'assets/xr/doc_icons', 'assets/web/doc_icons'],
    system_sound: ['system_sounds', 'audio', 'assets/xr/audio', 'assets/web/audio', 'media_proxy'],
    texture: ['textures', 'assets/web/textures', 'assets/xr/textures'],
    generic: [''],
};
const EXT_BY_KIND = {
    audio: ['.mp3', '.m4a', '.ogg', '.wav'],
    video: ['.mp4', '.webm', '.mov'],
    boxart: ['.webp', '.png', '.jpg', '.jpeg', '.gif'],
    doc_icon: ['.png', '.webp', '.jpg', '.jpeg', '.svg'],
    system_sound: ['.mp3', '.m4a', '.ogg', '.wav'],
    texture: ['.png', '.webp', '.jpg', '.jpeg', '.svg'],
    generic: [],
};
function cleanRelative(input) {
    let s = String(input ?? '').trim();
    if (!s)
        return '';
    if (/^(blob:|data:|https?:\/\/)/i.test(s))
        return s;
    try {
        s = decodeURI(s);
    }
    catch { }
    s = s.replace(/^\.\/+/, '').replace(/^\/+/, '');
    return s.replace(/\\+/g, '/');
}
function urlFromRelative(rel) {
    const s = String(rel ?? '').trim();
    if (!s)
        return '';
    if (/^(blob:|data:|https?:\/\/)/i.test(s))
        return s;
    return `./${s.replace(/^\.\/+/, '').replace(/^\/+/, '')}`;
}
function splitPathNameExt(raw) {
    const clean = cleanRelative(raw).split(/[?#]/)[0];
    const parts = clean.split('/').filter(Boolean);
    const base = parts.pop() ?? clean;
    const dot = base.lastIndexOf('.');
    const ext = dot > 0 ? base.slice(dot) : '';
    const name = dot > 0 ? base.slice(0, dot) : base;
    return { dir: parts.join('/'), base, name, ext };
}
function slugify(input) {
    return String(input ?? '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
function titleCase(input) {
    return String(input ?? '')
        .replace(/[-_]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
}
function unique(list) {
    const out = [];
    const seen = new Set();
    for (const item of list) {
        const s = String(item ?? '').trim();
        if (!s)
            continue;
        const key = s;
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push(s);
    }
    return out;
}
function inferKind(raw, fallback = 'generic') {
    const s = cleanRelative(raw).toLowerCase();
    if (/^audio\//.test(s) || /\/audio\//.test(s))
        return 'audio';
    if (/^(videos?|media)\//.test(s) || /\/(videos?|media)\//.test(s))
        return 'video';
    if (/^boxart\//.test(s) || /box-art|boxart/.test(s))
        return 'boxart';
    if (/^doc_icons\//.test(s) || /doc[_-]?icons/.test(s))
        return 'doc_icon';
    if (/^system_sounds\//.test(s) || /system[_-]?sounds/.test(s))
        return 'system_sound';
    return fallback;
}
export function buildJamOSMediaCandidateUrls(input, kind = 'generic', label) {
    const raw = String(input ?? '').trim();
    if (!raw)
        return [];
    if (/^(blob:|data:|https?:\/\/)/i.test(raw))
        return [raw];
    const resolvedKind = kind === 'generic' ? inferKind(raw, kind) : kind;
    const clean = cleanRelative(raw);
    const { base, name, ext } = splitPathNameExt(clean);
    const exts = ext ? [ext] : (EXT_BY_KIND[resolvedKind] ?? []);
    const sourceNames = unique([
        base,
        name && ext ? `${name}${ext}` : '',
        slugify(label || name) && ext ? `${slugify(label || name)}${ext}` : '',
    ].filter(Boolean));
    const title = titleCase(label || name);
    const fallbackNames = unique([
        ...sourceNames,
        ...exts.map((e) => `${slugify(label || name)}${e}`),
        ...exts.map((e) => `${title}${e}`),
        ...exts.map((e) => `${title.replace(/\s+/g, '%20')}${e}`),
        ...exts.map((e) => `${String(label || name).trim()}${e}`),
    ]);
    const roots = KIND_ROOTS[resolvedKind] ?? [''];
    const urls = [];
    const explicitProxy = /^media_proxy\//i.test(clean);
    // Explicit media_proxy is a real fallback authority path; do not rewrite it
    // to /audio first. For normal root/deployed media, root-first wins.
    if (explicitProxy)
        urls.push(urlFromRelative(clean));
    // Root-first: /audio, /videos, /boxart, /doc_icons, etc. always win.
    for (const root of roots) {
        if (!root)
            continue;
        if (explicitProxy && root === 'media_proxy')
            continue;
        for (const fname of fallbackNames)
            urls.push(urlFromRelative(`${root}/${fname}`));
    }
    // Then the exact authored path, so truly XR/web-exclusive files still work.
    if (!explicitProxy)
        urls.push(urlFromRelative(clean));
    // Then if the authored path already includes one root, try just its basename in root dirs.
    for (const root of roots) {
        if (!root)
            continue;
        urls.push(urlFromRelative(`${root}/${base}`));
    }
    return unique(urls);
}
export function resolveJamOSMediaUrlSync(input, kind = 'generic', label) {
    REPORT.resolveCalls += 1;
    REPORT.lastInput = String(input ?? '');
    REPORT.lastKind = kind;
    const candidates = buildJamOSMediaCandidateUrls(input, kind, label);
    const first = candidates[0] ?? '';
    const result = {
        input: String(input ?? ''),
        kind,
        label,
        url: first,
        candidates,
        verified: false,
        source: first ? 'sync-root-first' : 'empty',
        failedCandidates: [],
    };
    REPORT.lastResolvedUrl = first;
    REPORT.lastCandidates = candidates.slice(0, 12);
    return result;
}
async function urlExists(url) {
    const raw = String(url ?? '').trim();
    if (!raw)
        return false;
    if (/^(blob:|data:)/i.test(raw))
        return true;
    const now = Date.now();
    const cached = EXISTS_CACHE.get(raw);
    if (cached) {
        const ttl = cached.ok ? TTL_OK_MS : TTL_FAIL_MS;
        if (now - cached.t < ttl)
            return cached.ok;
    }
    REPORT.verifyCalls += 1;
    let href = raw;
    try {
        href = new URL(raw, window.location.href).href;
    }
    catch { }
    const opts = { cache: 'no-store', credentials: 'same-origin' };
    try {
        const head = await fetch(href, { ...opts, method: 'HEAD' });
        if (head.ok) {
            EXISTS_CACHE.set(raw, { ok: true, t: now, status: head.status });
            REPORT.verified += 1;
            return true;
        }
        if (head.status === 404 || head.status === 410) {
            EXISTS_CACHE.set(raw, { ok: false, t: now, status: head.status });
            REPORT.missing += 1;
            return false;
        }
    }
    catch (err) {
        // Fall through to range GET for hosts that reject HEAD.
    }
    try {
        const get = await fetch(href, { ...opts, method: 'GET', headers: { Range: 'bytes=0-0' } });
        const ok = get.ok || get.status === 206;
        EXISTS_CACHE.set(raw, { ok, t: now, status: get.status });
        if (ok)
            REPORT.verified += 1;
        else
            REPORT.missing += 1;
        return ok;
    }
    catch (err) {
        EXISTS_CACHE.set(raw, { ok: false, t: now, error: String(err?.message ?? err ?? 'fetch failed') });
        REPORT.missing += 1;
        return false;
    }
}
export async function resolveJamOSMediaUrlAsync(input, kind = 'generic', label) {
    const key = `${kind}\0${String(input ?? '')}\0${String(label ?? '')}`;
    const cached = RESOLVE_CACHE.get(key);
    if (cached?.verified)
        return cached;
    const sync = resolveJamOSMediaUrlSync(input, kind, label);
    const failed = [];
    for (const candidate of sync.candidates) {
        const ok = await urlExists(candidate);
        if (ok) {
            const result = { ...sync, url: candidate, verified: true, source: 'verified', failedCandidates: failed };
            RESOLVE_CACHE.set(key, result);
            REPORT.lastResolvedUrl = candidate;
            REPORT.lastFailedCandidates = failed.slice(0, 12);
            return result;
        }
        failed.push(candidate);
    }
    const fallback = {
        ...sync,
        verified: false,
        source: sync.url ? 'fallback-first-candidate' : 'empty',
        failedCandidates: failed,
    };
    RESOLVE_CACHE.set(key, fallback);
    REPORT.lastFailedCandidates = failed.slice(0, 12);
    return fallback;
}
export function warmJamOSProductionMedia(inputs, reason = 'warm') {
    REPORT.warmRequests += inputs.length;
    REPORT.lastWarmReason = reason;
    const queue = inputs
        .filter((item) => item?.src)
        .slice(0, 80);
    let i = 0;
    const pump = () => {
        const budget = Math.min(queue.length, i + 3);
        for (; i < budget; i++) {
            const item = queue[i];
            const key = `${item.kind}\0${item.src}\0${item.label ?? ''}`;
            if (WARMED.has(key))
                continue;
            WARMED.add(key);
            void resolveJamOSMediaUrlAsync(item.src, item.kind, item.label);
        }
        if (i < queue.length) {
            const cb = () => pump();
            try {
                const ric = window.requestIdleCallback;
                if (typeof ric === 'function')
                    ric(cb, { timeout: 600 });
                else
                    setTimeout(cb, 80);
            }
            catch {
                setTimeout(cb, 80);
            }
        }
    };
    try {
        setTimeout(pump, 120);
    }
    catch {
        pump();
    }
}
export function installJamOSProductionMediaResolverDiagnostics() {
    try {
        window.__JAMOS_PRODUCTION_MEDIA_RESOLVER_REPORT__ = () => ({
            ...REPORT,
            cacheSize: EXISTS_CACHE.size,
            resolveCacheSize: RESOLVE_CACHE.size,
            warmedCount: WARMED.size,
            rootFirstFolders: {
                audio: KIND_ROOTS.audio,
                video: KIND_ROOTS.video,
                boxart: KIND_ROOTS.boxart,
                doc_icon: KIND_ROOTS.doc_icon,
                system_sound: KIND_ROOTS.system_sound,
            },
            directoryScanning: false,
            note: 'Netlify/static hosts are resolved by known filenames + root-first candidates, not directory listing.',
        });
    }
    catch { }
}
