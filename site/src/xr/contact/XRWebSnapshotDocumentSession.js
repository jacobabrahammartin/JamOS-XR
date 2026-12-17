const LOCAL_SNAPSHOT_RUNTIME_REVISION = 'PASS69.509-contact-gpu-page-ring-1';
const PAGE_LOAD_TIMEOUT_MS = 8000;

function withTimeout(promise, timeoutMs, message, onTimeout = null) {
    let timer = 0;
    const timeout = new Promise((_, reject) => {
        timer = globalThis.setTimeout(() => {
            try { onTimeout?.(); } catch {}
            reject(new Error(message));
        }, Math.max(1, timeoutMs));
    });
    return Promise.race([promise, timeout]).finally(() => globalThis.clearTimeout(timer));
}

function normalizePageDescriptor(value, index) {
    if (!value)
        return null;
    if (typeof value === 'string') {
        return {
            pageNumber: index + 1,
            url: value,
            sourceWidth: 3360,
            sourceHeight: 2000,
        };
    }
    const url = String(value.url ?? '').trim();
    if (!url)
        return null;
    return {
        pageNumber: index + 1,
        url,
        sourceWidth: Math.max(1, Number(value.width) || 3360),
        sourceHeight: Math.max(1, Number(value.height) || 2000),
    };
}

function closeDecodedPage(record) {
    try { record?.bitmap?.close?.(); } catch {}
}

/**
 * PASS69.478 deterministic same-origin Contact snapshot document session.
 *
 * Vector source PDFs are rasterized once at package/build time into lossless
 * 3360x2000 PNG pages. Runtime owns only bounded same-origin fetch/decode and
 * keeps decoded ImageBitmaps directly: there is no PDF.js/CDN worker and no
 * intermediate per-page canvas that would resample typography before the final
 * XR viewport composition.
 */
export class XRWebSnapshotDocumentSession {
    constructor(options = {}) {
        this.pageRenderWidthPx = Math.max(960, Math.round(options.pageRenderWidthPx ?? 3072));
        this.pageGapPx = Math.max(0, Math.round(options.pageGapPx ?? 0));
        this.maxCachedPages = Math.max(1, Math.round(options.maxCachedPages ?? 2));
        this.onProgress = options.onProgress ?? (() => {});
        this.onPageRasterReady = options.onPageRasterReady ?? (() => {});
        this.onPageRasterEvicted = options.onPageRasterEvicted ?? (() => {});
        this.pageDescriptors = [];
        this.sourceId = null;
        this.generation = 0;
        this.state = 'closed';
        this.error = null;
        this.pageLayouts = [];
        this.documentHeightPx = 0;
        this.cache = new Map();
        this.renderTasks = new Map();
        this.annotationCache = new Map();
        this.touchCounter = 0;
        this.lastCloseReason = 'constructed';
        this.activeSuspensionReason = null;
        this.lastRenderCancellationReason = null;
    }

    async open(source) {
        const generation = ++this.generation;
        await this.closeInternal('replace-document', false);
        this.state = 'loading-manifest';
        this.error = null;
        this.activeSuspensionReason = null;
        const pages = Array.isArray(source?.pageUrls)
            ? source.pageUrls.map(normalizePageDescriptor).filter(Boolean)
            : [];
        if (!pages.length)
            throw new Error('XR Web Snapshot requires packaged local page rasters.');
        this.pageDescriptors = pages;
        this.sourceId = String(source?.sourceId ?? source?.pdfUrl ?? 'local-contact-snapshot');
        this.onProgress({ stage: 'loading-local-pages', loaded: 0, total: pages.length });
        try {
            if (generation !== this.generation)
                return false;
            this.state = 'building-layout';
            this.buildPageLayout();
            if (generation !== this.generation)
                return false;
            this.state = 'ready';
            this.onProgress({ stage: 'local-pages-ready', loaded: 0, total: pages.length });
            return true;
        }
        catch (error) {
            if (generation !== this.generation)
                return false;
            this.error = error;
            this.state = 'failed';
            throw error;
        }
    }

    buildPageLayout() {
        const layouts = [];
        let y = 0;
        for (const descriptor of this.pageDescriptors) {
            const scale = this.pageRenderWidthPx / Math.max(1, descriptor.sourceWidth);
            const width = Math.max(1, Math.round(descriptor.sourceWidth * scale));
            const height = Math.max(1, Math.round(descriptor.sourceHeight * scale));
            layouts.push({
                pageNumber: descriptor.pageNumber,
                y,
                width,
                height,
                scale,
                url: descriptor.url,
                sourceWidth: descriptor.sourceWidth,
                sourceHeight: descriptor.sourceHeight,
            });
            y += height + this.pageGapPx;
        }
        this.pageLayouts = layouts;
        this.documentHeightPx = Math.max(0, y - (layouts.length ? this.pageGapPx : 0));
    }

    get numPages() {
        return this.pageDescriptors.length;
    }

    getPageLayout(pageNumber) {
        return this.pageLayouts[Math.max(0, Number(pageNumber) - 1)] ?? null;
    }

    getVisiblePageNumbers(scrollY, viewportHeight, prefetchRadius = 1) {
        if (!this.pageLayouts.length)
            return [];
        const top = Math.max(0, Number(scrollY) || 0);
        const bottom = top + Math.max(1, Number(viewportHeight) || 1);
        const visible = [];
        for (const layout of this.pageLayouts) {
            if (layout.y < bottom && layout.y + layout.height > top)
                visible.push(layout.pageNumber);
        }
        const expanded = new Set(visible);
        const radius = Math.max(0, Math.round(prefetchRadius));
        for (const pageNumber of visible) {
            for (let delta = -radius; delta <= radius; delta += 1) {
                const candidate = pageNumber + delta;
                if (candidate >= 1 && candidate <= this.numPages)
                    expanded.add(candidate);
            }
        }
        return [...expanded].sort((a, b) => a - b);
    }

    getPageRingPageNumbers(scrollY, viewportHeight, maxPages = this.maxCachedPages, direction = 0) {
        if (!this.pageLayouts.length)
            return [];
        const limit = Math.max(1, Math.min(this.maxCachedPages, Math.round(Number(maxPages) || this.maxCachedPages)));
        const visible = this.getVisiblePageNumbers(scrollY, viewportHeight, 0);
        if (!visible.length)
            return [];
        if (visible.length >= limit)
            return visible.slice(0, limit);
        const selected = new Set(visible);
        let lower = Math.min(...visible) - 1;
        let upper = Math.max(...visible) + 1;
        const preferForward = Number(direction) > 0.0001;
        const preferBackward = Number(direction) < -0.0001;
        while (selected.size < limit && (lower >= 1 || upper <= this.numPages)) {
            const order = preferForward
                ? [upper, lower]
                : preferBackward
                    ? [lower, upper]
                    : [lower, upper];
            let admitted = false;
            for (const candidate of order) {
                if (candidate < 1 || candidate > this.numPages || selected.has(candidate))
                    continue;
                selected.add(candidate);
                admitted = true;
                if (selected.size >= limit)
                    break;
            }
            lower -= 1;
            upper += 1;
            if (!admitted && lower < 1 && upper > this.numPages)
                break;
        }
        return [...selected].sort((a, b) => a - b);
    }

    peekCachedPage(pageNumber) {
        return this.cache.get(Number(pageNumber)) ?? null;
    }

    getCachedPage(pageNumber) {
        const record = this.peekCachedPage(pageNumber);
        if (!record)
            return null;
        record.touched = ++this.touchCounter;
        return record;
    }

    async ensurePageRaster(pageNumber) {
        const numeric = Math.max(1, Math.round(Number(pageNumber) || 1));
        const cached = this.getCachedPage(numeric);
        if (cached)
            return cached;
        const existingTask = this.renderTasks.get(numeric);
        if (existingTask)
            return existingTask.promise;
        if (this.activeSuspensionReason)
            return null;
        const layout = this.getPageLayout(numeric);
        if (!layout)
            return null;
        const generation = this.generation;
        const abortController = new AbortController();
        const record = { cancelled: false, abortController, promise: null };
        record.promise = (async () => {
            this.onProgress({ stage: 'fetching-page', loaded: this.cache.size, total: this.numPages, pageNumber: numeric });
            const response = await withTimeout(
                fetch(layout.url, { cache: 'force-cache', signal: abortController.signal }),
                PAGE_LOAD_TIMEOUT_MS,
                `Timed out loading local Contact snapshot page ${numeric}.`,
                () => abortController.abort(),
            );
            if (!response.ok)
                throw new Error(`Local Contact snapshot page ${numeric} returned HTTP ${response.status}.`);
            const blob = await withTimeout(
                response.blob(),
                PAGE_LOAD_TIMEOUT_MS,
                `Timed out reading local Contact snapshot page ${numeric}.`,
                () => abortController.abort(),
            );
            if (generation !== this.generation || record.cancelled || this.activeSuspensionReason)
                return null;
            this.onProgress({ stage: 'decoding-page', loaded: this.cache.size, total: this.numPages, pageNumber: numeric });
            const bitmap = await withTimeout(
                createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }),
                PAGE_LOAD_TIMEOUT_MS,
                `Timed out decoding local Contact snapshot page ${numeric}.`,
            );
            if (generation !== this.generation || record.cancelled || this.activeSuspensionReason) {
                try { bitmap.close?.(); } catch {}
                return null;
            }
            const decoded = {
                pageNumber: numeric,
                bitmap,
                width: bitmap.width,
                height: bitmap.height,
                touched: ++this.touchCounter,
            };
            this.cache.set(numeric, decoded);
            this.onProgress({ stage: 'page-ready', loaded: this.cache.size, total: this.numPages, pageNumber: numeric });
            this.onPageRasterReady(decoded);
            return decoded;
        })().catch((error) => {
            if (record.cancelled || error?.name === 'AbortError')
                return null;
            if (generation === this.generation) {
                this.error = error;
                this.state = 'failed';
            }
            throw error;
        }).finally(() => {
            if (this.renderTasks.get(numeric) === record)
                this.renderTasks.delete(numeric);
        });
        this.renderTasks.set(numeric, record);
        return record.promise;
    }

    async ensurePages(pageNumbers) {
        if (this.activeSuspensionReason)
            return;
        const pages = [...new Set((pageNumbers ?? [])
            .map((value) => Math.round(Number(value) || 0))
            .filter((value) => value >= 1 && value <= this.numPages))]
            .slice(0, this.maxCachedPages);
        const protectedPages = new Set(pages);
        const incomingPages = pages.reduce((count, pageNumber) => count + (this.cache.has(pageNumber) ? 0 : 1), 0);
        this.evictLRU(protectedPages, this.maxCachedPages - incomingPages);
        const results = await Promise.allSettled(pages.map((pageNumber) => this.ensurePageRaster(pageNumber)));
        const rejected = results.find((result) => result.status === 'rejected');
        if (rejected)
            throw rejected.reason;
        this.evictLRU(protectedPages);
    }

    async getPageAnnotations() {
        return [];
    }

    evictLRU(protectedPages = new Set(), targetSize = this.maxCachedPages) {
        const limit = Math.max(0, Math.min(this.maxCachedPages, Math.round(Number(targetSize) || 0)));
        if (this.cache.size <= limit)
            return;
        const candidates = [...this.cache.values()]
            .filter((entry) => !protectedPages.has(entry.pageNumber))
            .sort((a, b) => a.touched - b.touched);
        while (this.cache.size > limit && candidates.length) {
            const victim = candidates.shift();
            this.cache.delete(victim.pageNumber);
            try { this.onPageRasterEvicted(victim, 'lru-evict'); } catch {}
            closeDecodedPage(victim);
        }
    }

    cancelActiveRenderTasks(reason = 'cancel-render-tasks') {
        const activeRecords = [...this.renderTasks.values()];
        this.renderTasks.clear();
        for (const record of activeRecords) {
            record.cancelled = true;
            try { record.abortController?.abort?.(); } catch {}
        }
        this.lastRenderCancellationReason = reason;
    }

    suspend(reason = 'xr-visibility-suspended') {
        this.activeSuspensionReason = String(reason || 'xr-visibility-suspended');
        this.cancelActiveRenderTasks(this.activeSuspensionReason);
    }

    abortPendingWork(reason = 'abort-pending-work') {
        ++this.generation;
        this.activeSuspensionReason = String(reason || 'abort-pending-work');
        this.cancelActiveRenderTasks(this.activeSuspensionReason);
        this.lastAbortPendingWorkReason = this.activeSuspensionReason;
    }

    resume(reason = 'xr-visibility-resumed') {
        this.activeSuspensionReason = null;
        this.lastResumeReason = reason;
    }

    async close(reason = 'close') {
        ++this.generation;
        return this.closeInternal(reason, true);
    }

    async closeInternal(reason, clearSource) {
        this.state = 'closing';
        this.cancelActiveRenderTasks(`${reason}:close`);
        for (const decoded of this.cache.values()) {
            try { this.onPageRasterEvicted(decoded, `${reason}:close`); } catch {}
            closeDecodedPage(decoded);
        }
        this.cache.clear();
        this.annotationCache.clear();
        this.pageLayouts = [];
        this.documentHeightPx = 0;
        this.error = null;
        this.activeSuspensionReason = null;
        if (clearSource) {
            this.pageDescriptors = [];
            this.sourceId = null;
        }
        this.state = 'closed';
        this.lastCloseReason = reason;
    }

    getDiagnostics() {
        return {
            owner: 'XRWebSnapshotDocumentSession',
            runtimeRevision: LOCAL_SNAPSHOT_RUNTIME_REVISION,
            runtimeMode: 'packaged-lossless-pages-direct-imagebitmap-gpu-ring',
            state: this.state,
            sourceId: this.sourceId,
            numPages: this.numPages,
            documentHeightPx: this.documentHeightPx,
            pageRenderWidthPx: this.pageRenderWidthPx,
            pageGapPx: this.pageGapPx,
            maxCachedPages: this.maxCachedPages,
            cachedPages: [...this.cache.keys()].sort((a, b) => a - b),
            activeRenderTasks: [...this.renderTasks.keys()].sort((a, b) => a - b),
            generation: this.generation,
            suspended: !!this.activeSuspensionReason,
            suspensionReason: this.activeSuspensionReason,
            lastCloseReason: this.lastCloseReason,
            lastRenderCancellationReason: this.lastRenderCancellationReason,
            error: this.error ? String(this.error?.message ?? this.error) : null,
        };
    }
}
