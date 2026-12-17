const XR_HOME_SECTION_VISUAL_ROUTE_BY_CARD_INDEX = Object.freeze({
    0: "about",
    1: "projects",
    2: "skills",
    3: "contact",
    4: "settings",
});
function normalizeXRVisualRouteToken(value) {
    return String(value ?? "")
        .trim()
        .toLowerCase()
        .replace(/^#?\/?/, "")
        .split(":")[0]
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}
/**
 * Resolves the legacy SectionVisuals route for immersive XR.
 *
 * Home is a preview surface: its selected card chooses the corresponding
 * section atmosphere. Once inside a section, the actual section route owns the
 * atmosphere. Skills keeps its dedicated SkillsBackdrop inside the section,
 * while the Home Skills card previews the legacy `skills` SectionVisual.
 */
export function resolveXRSectionVisualRoute(state) {
    const baseRoute = normalizeXRVisualRouteToken(state.route) || "home";
    if (baseRoute !== "home") {
        if (baseRoute === "about" || baseRoute === "projects" || baseRoute === "skills"
            || baseRoute === "contact" || baseRoute === "settings")
            return baseRoute;
        return "home";
    }
    const index = typeof state.activeCardIndex === "number" ? state.activeCardIndex : Number.NaN;
    if (Number.isInteger(index) && XR_HOME_SECTION_VISUAL_ROUTE_BY_CARD_INDEX[index]) {
        return XR_HOME_SECTION_VISUAL_ROUTE_BY_CARD_INDEX[index];
    }
    const cardToken = normalizeXRVisualRouteToken(state.activeCardLabel || state.activeCardId);
    if (cardToken.includes("about"))
        return "about";
    if (cardToken.includes("project"))
        return "projects";
    if (cardToken.includes("skill"))
        return "skills";
    if (cardToken.includes("contact"))
        return "contact";
    if (cardToken.includes("setting"))
        return "settings";
    return "home";
}
