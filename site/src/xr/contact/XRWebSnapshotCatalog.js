function versionedPDF(path, revision) {
    const separator = String(path).includes('?') ? '&' : '?';
    return `${path}${separator}v=${encodeURIComponent(String(revision || '1'))}`;
}

const SNAPSHOT_REVISION = '2026.08.20.478-hires-lossless-1';
const SOURCE_PAGE_WIDTH = 3360;
const SOURCE_PAGE_HEIGHT = 2000;

function localPages(id) {
    return Object.freeze([1, 2, 3].map((pageNumber) => Object.freeze({
        url: `./assets/xr/contact/snapshots/${id}-page-${pageNumber}.png?v=${encodeURIComponent(SNAPSHOT_REVISION)}`,
        width: SOURCE_PAGE_WIDTH,
        height: SOURCE_PAGE_HEIGHT,
    })));
}

const SNAPSHOTS = Object.freeze({
    linkedin: Object.freeze({
        id: 'linkedin',
        title: 'LinkedIn',
        pdfUrl: versionedPDF('/assets/contact-pdf-previews/linkedin-preview.pdf', SNAPSHOT_REVISION),
        pageUrls: localPages('linkedin'),
        canonicalUrl: 'https://www.linkedin.com/in/jacob-m-236a2888/',
        revision: SNAPSHOT_REVISION,
    }),
    github: Object.freeze({
        id: 'github',
        title: 'GitHub',
        pdfUrl: versionedPDF('/assets/contact-pdf-previews/github-preview.pdf', SNAPSHOT_REVISION),
        pageUrls: localPages('github'),
        canonicalUrl: 'https://github.com/jacobabrahammartin',
        revision: SNAPSHOT_REVISION,
    }),
    'portfolio-v15': Object.freeze({
        id: 'portfolio-v15',
        title: 'Portfolio Ver 1.5',
        pdfUrl: versionedPDF('/assets/contact-pdf-previews/portfolio-v15-preview.pdf', SNAPSHOT_REVISION),
        pageUrls: localPages('portfolio-v15'),
        canonicalUrl: 'https://orogamexrovert.my.canva.site/jam-os-1point5-jacob-martin-portfolio',
        revision: SNAPSHOT_REVISION,
    }),
});

function normalizeSnapshotId(value) {
    return String(value ?? '').trim().toLowerCase();
}

export const XR_WEB_SNAPSHOT_CATALOG = SNAPSHOTS;

export function getXRWebSnapshotDescriptor(snapshotId) {
    return SNAPSHOTS[normalizeSnapshotId(snapshotId)] ?? null;
}

export function resolveXRWebSnapshotForContactItem(item) {
    const explicit = getXRWebSnapshotDescriptor(item?.snapshotId);
    if (explicit)
        return explicit;
    const href = String(item?.href ?? '').trim();
    if (!href)
        return null;
    for (const descriptor of Object.values(SNAPSHOTS)) {
        if (descriptor.canonicalUrl === href)
            return descriptor;
    }
    return null;
}

export function makeStagedXRWebSnapshotDescriptor(snapshot, sourceCardIndex = null, source = 'contact-open-link') {
    if (!snapshot)
        return null;
    const numericCardIndex = sourceCardIndex == null ? Number.NaN : Number(sourceCardIndex);
    return Object.freeze({
        snapshotId: snapshot.id,
        title: snapshot.title,
        pdfUrl: snapshot.pdfUrl,
        pageUrls: snapshot.pageUrls,
        canonicalUrl: snapshot.canonicalUrl,
        revision: snapshot.revision,
        sourceCardIndex: Number.isFinite(numericCardIndex) && numericCardIndex >= 0 ? numericCardIndex : null,
        source: String(source || 'contact-open-link'),
    });
}
