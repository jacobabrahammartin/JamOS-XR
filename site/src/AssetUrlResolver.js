/**
 * Resolve runtime-owned public assets against the directory that contains the
 * deployed application, rather than against the browser's origin root.
 *
 * GitHub Pages serves JamOS XR from a repository subpath
 * (for example /JamOS-XR-PWA-Preview/). A leading slash therefore points
 * outside the repository and produces a 404 even when the asset is committed.
 * import.meta.url is the stable source of truth for both GitHub Pages and a
 * root-mounted Netlify deployment.
 */
export const JAM_OS_SITE_ROOT_URL = new URL('../', import.meta.url);

const EXTERNAL_URL_PATTERN = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;
const PREVIEW_INFO_URL = new URL('preview-info.json', JAM_OS_SITE_ROOT_URL).href;
const RAW_GITHUB_SITE_BASE = 'https://raw.githubusercontent.com';

let previewInfoPromise = null;

export function resolveJamOSAssetUrl(source) {
    const raw = String(source ?? '').trim();
    if (!raw)
        return raw;
    if (EXTERNAL_URL_PATTERN.test(raw))
        return raw;
    const siteRelativePath = raw.startsWith('/') ? raw.slice(1) : raw;
    return new URL(siteRelativePath, JAM_OS_SITE_ROOT_URL).href;
}

function getSiteRelativeAssetPath(source) {
    const raw = String(source ?? '').trim();
    if (!raw)
        return null;
    const resolved = EXTERNAL_URL_PATTERN.test(raw)
        ? new URL(raw)
        : new URL(resolveJamOSAssetUrl(raw));
    if (resolved.origin !== JAM_OS_SITE_ROOT_URL.origin
        || !resolved.pathname.startsWith(JAM_OS_SITE_ROOT_URL.pathname))
        return null;
    return resolved.pathname.slice(JAM_OS_SITE_ROOT_URL.pathname.length).replace(/^\/+/, '');
}

async function getJamOSPreviewInfo() {
    if (!previewInfoPromise) {
        previewInfoPromise = fetch(PREVIEW_INFO_URL, {
            cache: 'no-store',
            credentials: 'omit',
        }).then(async (response) => {
            if (!response.ok)
                return null;
            const info = await response.json();
            const sourceRepository = String(info?.sourceRepository ?? '');
            const sourceCommit = String(info?.sourceCommit ?? '');
            if (!/^[^/]+\/[^/]+$/.test(sourceRepository)
                || !/^[0-9a-f]{40}$/.test(sourceCommit))
                return null;
            return { sourceRepository, sourceCommit };
        }).catch(() => null);
    }
    return previewInfoPromise;
}

export async function getJamOSAssetFallbackUrls(source) {
    const relativePath = getSiteRelativeAssetPath(source);
    if (!relativePath?.startsWith('assets/xr/'))
        return [];
    const previewInfo = await getJamOSPreviewInfo();
    if (!previewInfo)
        return [];
    return [
        `${RAW_GITHUB_SITE_BASE}/${previewInfo.sourceRepository}/${previewInfo.sourceCommit}/site/${relativePath}`,
    ];
}

/**
 * Attempt the deployed-site URL first. If the preview distribution intentionally
 * omitted the large XR catalog, resolve its immutable source commit from
 * preview-info.json and retry directly against raw GitHub. This protects first
 * entry before the service worker is controlling the page and avoids relying on
 * a warm cache or a prior page visit.
 */
export function loadGLTFWithJamOSAssetFallback(loader, source, onLoad, onProgress, onError) {
    const primaryUrl = resolveJamOSAssetUrl(source);
    const attemptedUrls = [primaryUrl];
    const finishError = (error) => {
        try {
            onError?.(error, attemptedUrls.slice());
        }
        catch { }
    };
    const attempt = (url, isFallback = false) => {
        if (url && !attemptedUrls.includes(url))
            attemptedUrls.push(url);
        loader.load(url, onLoad, onProgress, (error) => {
            if (isFallback) {
                finishError(error);
                return;
            }
            void getJamOSAssetFallbackUrls(source).then((fallbackUrls) => {
                const nextUrl = fallbackUrls.find(candidate => !attemptedUrls.includes(candidate));
                if (!nextUrl) {
                    finishError(error);
                    return;
                }
                attempt(nextUrl, true);
            }).catch(() => finishError(error));
        });
    };
    attempt(primaryUrl);
}
