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

export function resolveJamOSAssetUrl(source) {
    const raw = String(source ?? '').trim();
    if (!raw)
        return raw;
    if (EXTERNAL_URL_PATTERN.test(raw))
        return raw;
    const siteRelativePath = raw.startsWith('/') ? raw.slice(1) : raw;
    return new URL(siteRelativePath, JAM_OS_SITE_ROOT_URL).href;
}
