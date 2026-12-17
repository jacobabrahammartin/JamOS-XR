const URL_PROPS = [
    'background-image',
    'mask-image',
    '-webkit-mask-image',
    'border-image-source',
    'list-style-image',
    'content',
    'cursor',
    'filter',
];
const FOREIGN_OBJECT_HOSTILE_PROPS = new Set([
    'backdrop-filter',
    '-webkit-backdrop-filter',
]);
const COMPUTED_STYLE_SKIP_PREFIXES = [
    'animation',
    'transition',
    'scroll-',
    'will-change',
    'contain-intrinsic',
    'touch-action',
    'caret-color',
    'accent-color',
    'pointer-events',
    'user-select',
    '-webkit-user-select',
    '-webkit-tap-highlight',
    '-webkit-touch-callout',
    'resize',
];
const EXCLUDED_TAGS = new Set(['SCRIPT', 'NOSCRIPT', 'IFRAME']);
const XLINK_NS = 'http://www.w3.org/1999/xlink';
const HTTP_PROTOCOL_RE = /^https?:$/i;
function shouldSkipProperty(prop) {
    for (let i = 0; i < COMPUTED_STYLE_SKIP_PREFIXES.length; i += 1) {
        if (prop.startsWith(COMPUTED_STYLE_SKIP_PREFIXES[i]))
            return true;
    }
    return false;
}
function toAbsoluteUrl(url, base = window.location.href) {
    try {
        return new URL(url, base).href;
    }
    catch {
        return url;
    }
}
function isDataUrl(url) {
    return /^data:/i.test(url);
}
function isBlobUrl(url) {
    return /^blob:/i.test(url);
}
function isSameOrigin(url) {
    try {
        return new URL(url, window.location.href).origin === window.location.origin;
    }
    catch {
        return true;
    }
}
function isFetchableRemoteUrl(url) {
    try {
        return HTTP_PROTOCOL_RE.test(new URL(url, window.location.href).protocol);
    }
    catch {
        return false;
    }
}
function extractUrls(value) {
    const matches = Array.from(value.matchAll(/url\((['"]?)(.*?)\1\)/g));
    const urls = [];
    for (let i = 0; i < matches.length; i += 1) {
        const next = matches[i]?.[2]?.trim();
        if (next && next !== 'none')
            urls.push(next);
    }
    return urls;
}
function replaceUrl(value, originalUrl, replacement) {
    const escaped = originalUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return value.replace(new RegExp(`url\\((['"]?)${escaped}\\1\\)`, 'g'), `url("${replacement}")`);
}
function estimateStringBytes(value) {
    return value.length * 2;
}
class FetchLimiter {
    maxConcurrent;
    active = 0;
    queue = [];
    constructor(maxConcurrent) {
        this.maxConcurrent = Math.max(1, Math.floor(maxConcurrent));
    }
    get pending() {
        return this.queue.length;
    }
    async run(task) {
        await this.acquire();
        try {
            return await task();
        }
        finally {
            this.release();
        }
    }
    acquire() {
        if (this.active < this.maxConcurrent) {
            this.active += 1;
            return Promise.resolve();
        }
        return new Promise((resolve) => {
            this.queue.push(() => {
                this.active += 1;
                resolve();
            });
        });
    }
    release() {
        if (this.active > 0)
            this.active -= 1;
        const next = this.queue.shift();
        if (next)
            next();
    }
}
export class CrossOriginResourceInliner {
    proxyPath;
    requestInit;
    dataUrlCache = new Map();
    failedUntil = new Map();
    inflight = new Map();
    maxCacheEntries;
    maxCacheBytes;
    fetchTimeoutMs;
    maxDataUrlBytes;
    failureTtlMs;
    preferProxy;
    fetchLimiter;
    cacheBytes = 0;
    disposed = false;
    constructor(options = {}) {
        this.proxyPath = options.proxyPath ?? '/api/cors-proxy';
        this.requestInit = options.requestInit;
        this.maxCacheEntries = Math.max(32, options.maxCacheEntries ?? 256);
        this.maxCacheBytes = Math.max(1_048_576, options.maxCacheBytes ?? 32 * 1_048_576);
        this.fetchTimeoutMs = Math.max(500, options.fetchTimeoutMs ?? 4_000);
        this.maxDataUrlBytes = Math.max(32 * 1024, options.maxDataUrlBytes ?? 2 * 1_048_576);
        this.failureTtlMs = Math.max(1_000, options.failureTtlMs ?? 15_000);
        this.preferProxy = !!options.preferProxy;
        this.fetchLimiter = new FetchLimiter(options.maxConcurrentFetches ?? 8);
    }
    async prepareCloneForSnapshot(sourceRoot, cloneRoot, options) {
        this.assertNotDisposed();
        const textOnly = !!options?.transparentizeTextOnly;
        const removeSet = this.buildRemovalSet(cloneRoot, options?.removeSelectors ?? []);
        const pendingRemovals = new Set();
        const deferredMutations = [];
        const asyncTasks = [];
        const prewarmCollector = new Map();
        this.walkPaired(sourceRoot, cloneRoot, (source, clone) => {
            if (removeSet.has(clone) || EXCLUDED_TAGS.has(clone.tagName)) {
                pendingRemovals.add(clone);
                return false;
            }
            this.copyAttributes(source, clone, deferredMutations);
            this.copyComputedStyles(source, clone, textOnly);
            this.collectIntrinsicUrls(source, prewarmCollector);
            this.collectStyleUrls(source, prewarmCollector);
            asyncTasks.push(this.inlineIntrinsicResources(source, clone));
            asyncTasks.push(this.inlineStyleUrls(source, clone));
            return true;
        });
        if (prewarmCollector.size > 0) {
            await Promise.allSettled(prewarmCollector.values());
        }
        if (asyncTasks.length > 0) {
            await Promise.all(asyncTasks);
        }
        for (let i = 0; i < deferredMutations.length; i += 1) {
            try {
                deferredMutations[i]();
            }
            catch {
                // ignored intentionally
            }
        }
        pendingRemovals.forEach((node) => {
            try {
                node.remove();
            }
            catch {
                // ignored intentionally
            }
        });
    }
    async prewarm(urls) {
        this.assertNotDisposed();
        const tasks = [];
        for (const url of urls) {
            const abs = toAbsoluteUrl(url);
            if (!this.shouldAttemptInline(abs) || this.dataUrlCache.has(abs))
                continue;
            tasks.push(this.toDataUri(abs).catch(() => undefined));
        }
        if (tasks.length > 0)
            await Promise.allSettled(tasks);
    }
    clearCache() {
        this.dataUrlCache.clear();
        this.cacheBytes = 0;
    }
    clearFailures() {
        this.failedUntil.clear();
    }
    getStats() {
        this.pruneFailures();
        return {
            cacheEntries: this.dataUrlCache.size,
            cacheBytes: this.cacheBytes,
            inflight: this.inflight.size,
            failures: this.failedUntil.size,
            pendingFetches: this.fetchLimiter.pending,
        };
    }
    dispose() {
        this.disposed = true;
        this.clearCache();
        this.clearFailures();
        this.inflight.clear();
    }
    async toDataUri(url) {
        this.assertNotDisposed();
        const abs = toAbsoluteUrl(url);
        if (!this.shouldAttemptInline(abs)) {
            throw new Error(`Unsupported or non-inlineable resource URL: ${abs}`);
        }
        const cached = this.touchCache(abs);
        if (cached)
            return cached;
        const blockedUntil = this.failedUntil.get(abs);
        if (blockedUntil && blockedUntil > Date.now()) {
            throw new Error(`Recent inline failure cached for resource: ${abs}`);
        }
        if (blockedUntil)
            this.failedUntil.delete(abs);
        const existing = this.inflight.get(abs);
        if (existing)
            return existing;
        const task = this.toDataUriInner(abs);
        this.inflight.set(abs, task);
        try {
            return await task;
        }
        finally {
            this.inflight.delete(abs);
        }
    }
    assertNotDisposed() {
        if (this.disposed) {
            throw new Error('CrossOriginResourceInliner has been disposed');
        }
    }
    buildRemovalSet(root, selectors) {
        const set = new Set();
        if (selectors.length === 0)
            return set;
        try {
            root.querySelectorAll(selectors.join(',')).forEach((node) => set.add(node));
        }
        catch {
            // selector may be invalid; safe to ignore
        }
        return set;
    }
    walkPaired(sourceRoot, cloneRoot, visit) {
        const stack = [[sourceRoot, cloneRoot]];
        while (stack.length > 0) {
            const pair = stack.pop();
            if (!pair)
                break;
            const [source, clone] = pair;
            const shouldDescend = visit(source, clone) !== false;
            if (!shouldDescend)
                continue;
            const sourceChildren = source.children;
            const cloneChildren = clone.children;
            const count = Math.min(sourceChildren.length, cloneChildren.length);
            for (let i = count - 1; i >= 0; i -= 1) {
                const nextSource = sourceChildren.item(i);
                const nextClone = cloneChildren.item(i);
                if (nextSource instanceof Element && nextClone instanceof Element) {
                    stack.push([nextSource, nextClone]);
                }
            }
        }
    }
    shouldAttemptInline(abs) {
        return !!abs && !isDataUrl(abs) && !isBlobUrl(abs) && !isSameOrigin(abs) && isFetchableRemoteUrl(abs);
    }
    collectIntrinsicUrls(source, collector) {
        const url = this.getIntrinsicSourceUrl(source);
        if (!url)
            return;
        const abs = toAbsoluteUrl(url);
        if (!this.shouldAttemptInline(abs) || collector.has(abs) || this.dataUrlCache.has(abs))
            return;
        collector.set(abs, this.toDataUri(abs).catch(() => abs));
    }
    collectStyleUrls(source, collector) {
        const computed = window.getComputedStyle(source);
        for (let i = 0; i < URL_PROPS.length; i += 1) {
            const prop = URL_PROPS[i];
            const value = computed.getPropertyValue(prop);
            if (!value || !value.includes('url('))
                continue;
            const urls = extractUrls(value);
            for (let j = 0; j < urls.length; j += 1) {
                const abs = toAbsoluteUrl(urls[j]);
                if (!this.shouldAttemptInline(abs) || collector.has(abs) || this.dataUrlCache.has(abs))
                    continue;
                collector.set(abs, this.toDataUri(abs).catch(() => abs));
            }
        }
    }
    getIntrinsicSourceUrl(source) {
        if (source instanceof HTMLImageElement) {
            return source.currentSrc || source.src || undefined;
        }
        if (source instanceof HTMLPictureElement) {
            const img = source.querySelector('img');
            return img ? (img.currentSrc || img.src || undefined) : undefined;
        }
        if (source instanceof SVGImageElement) {
            return source.href.baseVal || undefined;
        }
        if (source instanceof HTMLVideoElement) {
            return source.poster || undefined;
        }
        return undefined;
    }
    copyAttributes(source, clone, deferredMutations) {
        if (clone instanceof HTMLInputElement && source instanceof HTMLInputElement) {
            clone.value = source.value;
            clone.checked = source.checked;
        }
        if (clone instanceof HTMLTextAreaElement && source instanceof HTMLTextAreaElement) {
            clone.value = source.value;
        }
        if (clone instanceof HTMLSelectElement && source instanceof HTMLSelectElement) {
            clone.value = source.value;
        }
        if (source instanceof HTMLCanvasElement && clone instanceof HTMLCanvasElement) {
            this.queueCanvasBake(source, clone, deferredMutations);
        }
    }
    queueCanvasBake(source, clone, deferredMutations) {
        let rect;
        try {
            rect = source.getBoundingClientRect();
        }
        catch {
            rect = new DOMRect(0, 0, 0, 0);
        }
        if (rect.width <= 0 || rect.height <= 0 || source.width === 0 || source.height === 0) {
            deferredMutations.push(() => {
                clone.style.background = 'transparent';
            });
            return;
        }
        let dataUrl = null;
        try {
            dataUrl = source.toDataURL('image/png');
        }
        catch {
            dataUrl = null;
        }
        if (!dataUrl) {
            deferredMutations.push(() => {
                clone.setAttribute('data-mag-inlined-canvas-placeholder', 'true');
                clone.style.background = 'transparent';
            });
            return;
        }
        const cssText = clone.style.cssText;
        const width = `${rect.width}px`;
        const height = `${rect.height}px`;
        deferredMutations.push(() => {
            if (!clone.isConnected)
                return;
            const img = document.createElement('img');
            img.src = dataUrl;
            img.style.cssText = cssText;
            img.style.width = width;
            img.style.height = height;
            img.style.display = 'block';
            img.setAttribute('data-mag-inlined-canvas-placeholder', 'true');
            clone.replaceWith(img);
        });
    }
    copyComputedStyles(source, clone, textOnlyMode) {
        const computed = window.getComputedStyle(source);
        const target = clone instanceof HTMLElement ? clone.style : clone.style;
        let hadBackdropFilter = false;
        for (let i = 0; i < computed.length; i += 1) {
            const prop = computed.item(i);
            if (shouldSkipProperty(prop))
                continue;
            if (FOREIGN_OBJECT_HOSTILE_PROPS.has(prop)) {
                const val = computed.getPropertyValue(prop);
                if (val && val !== 'none')
                    hadBackdropFilter = true;
                continue;
            }
            if (prop === 'filter') {
                const val = computed.getPropertyValue(prop);
                if (val && val !== 'none' && /blur/i.test(val)) {
                    target.setProperty('filter', 'none', 'important');
                    continue;
                }
            }
            if (prop === 'clip-path') {
                const val = computed.getPropertyValue(prop);
                if (val && /url\(/i.test(val)) {
                    target.setProperty('clip-path', 'none', 'important');
                    continue;
                }
            }
            if (prop === 'mask-image' || prop === '-webkit-mask-image') {
                const val = computed.getPropertyValue(prop);
                if (val && /url\(/i.test(val)) {
                    target.setProperty(prop, 'none', 'important');
                    continue;
                }
            }
            try {
                target.setProperty(prop, computed.getPropertyValue(prop), computed.getPropertyPriority(prop));
            }
            catch {
                // ignored intentionally
            }
        }
        if (hadBackdropFilter && !textOnlyMode) {
            const bg = computed.backgroundColor;
            const isTransparent = !bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)';
            if (isTransparent) {
                target.setProperty('background-color', 'rgba(5, 11, 20, 0.92)', 'important');
            }
            else {
                target.setProperty('background-color', this.boostAlpha(bg, 0.92), 'important');
            }
        }
        if (textOnlyMode) {
            target.setProperty('background', 'transparent', 'important');
            target.setProperty('background-color', 'transparent', 'important');
            target.setProperty('background-image', 'none', 'important');
            target.setProperty('box-shadow', 'none', 'important');
            target.setProperty('text-shadow', computed.getPropertyValue('text-shadow') || 'none');
            target.setProperty('border-color', 'transparent', 'important');
            target.setProperty('outline-color', 'transparent', 'important');
            if (clone instanceof SVGElement) {
                target.setProperty('fill', 'transparent', 'important');
                target.setProperty('stroke', 'transparent', 'important');
            }
            if (clone instanceof HTMLElement && clone.children.length > 0) {
                target.setProperty('color', computed.color);
            }
        }
    }
    boostAlpha(color, minAlpha) {
        const m = color.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+))?\s*\)/);
        if (!m)
            return color;
        const r = m[1];
        const g = m[2];
        const b = m[3];
        const a = m[4] !== undefined ? Math.max(parseFloat(m[4]), minAlpha) : 1;
        return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    async inlineIntrinsicResources(source, clone) {
        if (source instanceof HTMLImageElement && clone instanceof HTMLImageElement) {
            const src = source.currentSrc || source.src;
            if (src)
                clone.src = await this.maybeInlineUrl(src);
            clone.removeAttribute('srcset');
            clone.setAttribute('crossorigin', 'anonymous');
            return;
        }
        if (source instanceof HTMLPictureElement && clone instanceof HTMLPictureElement) {
            const cloneImg = clone.querySelector('img');
            const sourceImg = source.querySelector('img');
            if (sourceImg && cloneImg) {
                const src = sourceImg.currentSrc || sourceImg.src;
                if (src)
                    cloneImg.src = await this.maybeInlineUrl(src);
                cloneImg.removeAttribute('srcset');
                cloneImg.setAttribute('crossorigin', 'anonymous');
            }
            clone.querySelectorAll('source').forEach((node) => node.remove());
            return;
        }
        if (source instanceof SVGImageElement && clone instanceof SVGImageElement) {
            const href = source.href.baseVal;
            if (href)
                clone.setAttributeNS(XLINK_NS, 'href', await this.maybeInlineUrl(href));
            return;
        }
        if (source instanceof HTMLVideoElement && clone instanceof HTMLVideoElement) {
            if (source.poster)
                clone.poster = await this.maybeInlineUrl(source.poster);
            clone.removeAttribute('src');
            clone.pause();
            return;
        }
        if (source instanceof HTMLLinkElement && clone instanceof HTMLLinkElement && source.rel === 'stylesheet') {
            const href = source.href;
            if (href && (isSameOrigin(href) || !href.startsWith('http')))
                return;
            clone.remove();
        }
    }
    async inlineStyleUrls(source, clone) {
        const computed = window.getComputedStyle(source);
        const target = clone instanceof HTMLElement ? clone.style : clone.style;
        for (let i = 0; i < URL_PROPS.length; i += 1) {
            const prop = URL_PROPS[i];
            const value = computed.getPropertyValue(prop);
            if (!value || !value.includes('url('))
                continue;
            const urls = extractUrls(value);
            if (urls.length === 0)
                continue;
            let nextValue = value;
            for (let j = 0; j < urls.length; j += 1) {
                const replacement = await this.maybeInlineUrl(urls[j]);
                nextValue = replaceUrl(nextValue, urls[j], replacement);
            }
            try {
                target.setProperty(prop, nextValue, computed.getPropertyPriority(prop));
            }
            catch {
                // ignored intentionally
            }
        }
    }
    async maybeInlineUrl(url) {
        const abs = toAbsoluteUrl(url);
        if (!this.shouldAttemptInline(abs))
            return abs;
        try {
            return await this.toDataUri(abs);
        }
        catch {
            return this.buildProxyUrl(abs);
        }
    }
    async toDataUriInner(abs) {
        const directUrl = abs;
        const proxyUrl = this.buildProxyUrl(abs);
        const order = this.preferProxy ? [proxyUrl, directUrl] : [directUrl, proxyUrl];
        let lastError = null;
        for (let i = 0; i < order.length; i += 1) {
            try {
                const dataUrl = await this.fetchToDataUri(order[i]);
                this.setCache(abs, dataUrl);
                this.failedUntil.delete(abs);
                return dataUrl;
            }
            catch (error) {
                lastError = error;
            }
        }
        this.failedUntil.set(abs, Date.now() + this.failureTtlMs);
        throw lastError instanceof Error ? lastError : new Error(`Failed to inline resource: ${abs}`);
    }
    async fetchToDataUri(url) {
        return this.fetchLimiter.run(async () => {
            const controller = new AbortController();
            const timer = window.setTimeout(() => controller.abort(), this.fetchTimeoutMs);
            try {
                const init = {
                    mode: 'cors',
                    credentials: 'omit',
                    cache: 'force-cache',
                    ...this.requestInit,
                    signal: controller.signal,
                };
                const response = await fetch(url, init);
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status} for ${url}`);
                }
                const blob = await response.blob();
                if (blob.size <= 0) {
                    throw new Error(`Empty resource body for ${url}`);
                }
                if (blob.size > this.maxDataUrlBytes) {
                    throw new Error(`Resource too large to inline (${blob.size} bytes): ${url}`);
                }
                return await this.blobToDataUrl(blob);
            }
            finally {
                clearTimeout(timer);
            }
        });
    }
    blobToDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
            reader.onload = () => resolve(String(reader.result));
            reader.readAsDataURL(blob);
        });
    }
    buildProxyUrl(abs) {
        return `${this.proxyPath}?url=${encodeURIComponent(abs)}`;
    }
    touchCache(abs) {
        const entry = this.dataUrlCache.get(abs);
        if (!entry)
            return null;
        this.dataUrlCache.delete(abs);
        this.dataUrlCache.set(abs, entry);
        return entry.dataUrl;
    }
    setCache(abs, dataUrl) {
        const existing = this.dataUrlCache.get(abs);
        if (existing) {
            this.cacheBytes -= existing.approxBytes;
            this.dataUrlCache.delete(abs);
        }
        const entry = {
            dataUrl,
            approxBytes: estimateStringBytes(dataUrl),
        };
        this.dataUrlCache.set(abs, entry);
        this.cacheBytes += entry.approxBytes;
        this.trimCache();
    }
    trimCache() {
        while (this.dataUrlCache.size > this.maxCacheEntries || this.cacheBytes > this.maxCacheBytes) {
            const first = this.dataUrlCache.keys().next();
            if (first.done)
                break;
            const key = first.value;
            const entry = this.dataUrlCache.get(key);
            if (entry)
                this.cacheBytes -= entry.approxBytes;
            this.dataUrlCache.delete(key);
        }
    }
    pruneFailures() {
        const now = Date.now();
        for (const [url, until] of this.failedUntil) {
            if (until <= now)
                this.failedUntil.delete(url);
        }
    }
}
