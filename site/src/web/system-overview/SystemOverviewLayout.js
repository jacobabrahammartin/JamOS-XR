/* #region Event-driven System Overview composition */
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export function resolveSystemOverviewLayout({width, height, bodyHeight, paneWidth, surface = "desktop"}) {
    const w = Math.max(1, Math.round(width)), h = Math.max(1, Math.round(height));
    const profile = surface === "handheld" ? (w < h ? "portrait" : "landscape") : "desktop";
    const pane = Math.max(1, paneWidth ?? (w - 36) / 3);
    const body = Math.max(1, bodyHeight ?? h - (profile === "portrait" ? 100 : 56));
    const portrait = profile === "portrait";
    const top = 42, bottom = 18;
    const row = Math.max(1, (body - top - bottom) / 12);
    return Object.freeze({
        profile, key: [profile,w,h,Math.round(body),Math.round(pane)].join(":"),
        pane, body, top, bottom, row, overscan: 0,
        labelWidth: pane * (portrait ? .66 : .46),
        font: portrait ? clamp(pane * .065, 8, 10) : clamp((body-60)/18, 7, 10),
        number: clamp(row * .55, 12, 21),
        donutWidth: pane * .44,
        donutSmallWidth: pane * (portrait ? .44 : .22),
        donutViewHeight: portrait ? 1 : .45,
        donutFont: clamp(pane * .065, 8, 13),
        donutValue: clamp(pane * .082, 10, 17),
        domRail: portrait ? .57 : .74,
        cardRail: portrait ? .315 : .25,
        cardWidth: pane * (portrait ? .60 : .47),
        cardFont: portrait ? clamp(row / 4.6, 7, 8.5) : clamp(row / 2.5, 6, 9),
        domPadding: 1.06, cardPadding: 1.06,
        domGap: portrait ? .35 : .22,
        cardGap: portrait ? 2.0 : .28,
        domViewWidth: portrait ? .91 : .43,
        domViewHeight: portrait ? .32 : .72,
        cardViewWidth: portrait ? .33 : .43,
        cardViewHeight: .80,
        domFrameX: portrait ? 0 : -.49,
        cardFrameX: portrait ? .60 : .49,
        donutEdge: 0,
        donutScale: 1.2,
        domSlots: portrait ? [.12,.21,.30,.73,.81,.89,.96] :
            Array.from({length:7}, (_,i)=>(top + i * (body-top-bottom)/6)/body),
        donutSlots: Object.freeze(portrait ? [[.73,.18],[.27,.18],[.26,.76],[.74,.76],[.26,.94],[.74,.94]] : [[.75,.15],[.25,.15],[.125,.90],[.375,.90],[.625,.90],[.875,.90]]),
    });
}
export function resolveOverviewSpacing({positions,targets,starts,previousGap,nextGap}) {
    const ratio=nextGap/previousGap;
    return {
        positions:positions.map((value,i)=>starts[i]+(value-starts[i])*ratio),
        targets:targets.map((value,i)=>starts[i]+(value-starts[i])*ratio),
    };
}
/* #endregion */
