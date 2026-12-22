/* #region Event-driven System Overview layout */
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export function resolveSystemOverviewLayout({width, height, surface = "desktop"}) {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const profile = (() => {
        switch (surface) {
            case "handheld": return w < h ? "portrait" : "landscape";
            default: return "desktop";
        }
    })();
    const portrait = profile === "portrait";
    const pane = Math.max(1, (w - 36) / 3);
    return Object.freeze({
        profile, key: [profile, w, h].join(":"),
        pane,
        labelWidth: clamp(pane * .48, 42, 126),
        font: clamp(pane * .063, 8, 11),
        number: clamp(pane * .14, 14, 23),
        donutFont: clamp(pane * .08, 8, 15),
        donutValue: clamp(pane * .10, 10, 19),
        domRail: portrait ? .54 : .72,
        cardRail: portrait ? .34 : .30,
        cardWidth: clamp(pane * (portrait ? .64 : .58), 42, 160),
        cardFont: portrait ? 8 : clamp((h - 100) / 40, 7, 10),
        domPadding: portrait ? 1.9 : 1.65,
        cardPadding: portrait ? 2.5 : 1.8,
        top: portrait ? 50 : 35,
        bottom: 14,
        overscan: 0,
        // Pairs keep full authored labels apart above and below the ring.
        donutSlots: Object.freeze([[.73,.23],[.27,.23],[.26,.70],[.74,.70],[.26,.86],[.74,.86]]),
    });
}
/* #endregion */
