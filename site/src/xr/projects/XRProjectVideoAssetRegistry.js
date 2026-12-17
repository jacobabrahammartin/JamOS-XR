const XR_PROJECTS_FALLBACK_ENTRY_VIDEO = "/media_proxy/jamos_proxy_entry.mp4";
function cleanString(value) {
    const normalized = String(value ?? "").trim();
    return normalized ? normalized : null;
}
function normalizeRuntimeUrl(value) {
    const cleaned = cleanString(value);
    if (!cleaned)
        return null;
    if (/^(?:https?:|blob:|data:|\/)/i.test(cleaned))
        return cleaned;
    return `/${cleaned.replace(/^(?:\.\/)+/, "")}`;
}
function normalizeProjectId(value, cardIndex) {
    const cleaned = cleanString(value);
    if (cleaned)
        return cleaned;
    return `projects-index-${Math.max(0, Math.round(cardIndex))}`;
}
/**
 * PASS69.154 — ordered XR-owned Projects media source contract.
 *
 * Each playable Projects card retains its authored /videos URL as the first
 * candidate and one explicit packaged fallback. Existence is determined by the
 * real GET/decode transaction in XRProjectVideoPlaybackAuthority; no HEAD probe,
 * browser-video handoff, global proxy mode, or runtime filename guessing exists.
 */
export function resolveXRProjectVideoAsset(input) {
    const cardIndex = Math.max(0, Math.round(input.cardIndex));
    const projectId = normalizeProjectId(input.projectId, cardIndex);
    const projectLabel = cleanString(input.projectLabel) ?? projectId;
    const authoredVideoUrl = normalizeRuntimeUrl(input.authoredVideoUrl);
    const posterUrl = normalizeRuntimeUrl(input.posterUrl);
    if (input.isMoreCard || !authoredVideoUrl) {
        return {
            cardIndex,
            projectId,
            projectLabel,
            sourceMode: "unavailable",
            videoUrl: null,
            authoredVideoUrl,
            fallbackVideoUrl: null,
            posterUrl,
            expectedContainer: "mp4",
            loop: false,
            muted: true,
            reason: input.isMoreCard
                ? "Projects More card has no video playback contract."
                : "No video source is declared for this Projects card.",
        };
    }
    return {
        cardIndex,
        projectId,
        projectLabel,
        sourceMode: "authored-first",
        videoUrl: authoredVideoUrl,
        authoredVideoUrl,
        fallbackVideoUrl: XR_PROJECTS_FALLBACK_ENTRY_VIDEO,
        posterUrl,
        expectedContainer: "mp4",
        loop: true,
        muted: false,
        reason: "XR attempts the authored Projects MP4 first, enables its embedded audio through the event-driven playback authority, and uses the packaged entry proxy only after a confirmed pre-first-frame failure.",
    };
}
export const XR_PROJECT_VIDEO_ASSET_REGISTRY_REPORT = Object.freeze({
    authority: "PASS69.154-XRProjectVideoAssetRegistry",
    fallbackVideo: XR_PROJECTS_FALLBACK_ENTRY_VIDEO,
    sourceSelection: "ordered-authored-get-decode-first-then-single-fallback",
    authoredPathRequestsAllowed: true,
    separateHeadProbeAllowed: false,
    runtimeFilenameGuessingAllowed: false,
    fallbackWithoutConfirmedFailureAllowed: false,
});
