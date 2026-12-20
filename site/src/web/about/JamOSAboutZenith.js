// #region About Zenith — viewport policy and projective constraints
// Screen-space margins are CSS pixels; the camera, authored geometry and host clock
// remain the authorities for the Three.js transform.
const profiles = Object.freeze({
    'desktop-windowed': Object.freeze({ x: 24, top: 22, bottom: 22, fraction: .90 }),
    'desktop-fullscreen': Object.freeze({ x: 24, top: 20, bottom: 20, fraction: .94 }),
    'mobile-landscape-windowed': Object.freeze({ x: 12, top: 12, bottom: 12, fraction: .92 }),
    'mobile-landscape-fullscreen': Object.freeze({ x: 12, top: 10, bottom: 12, fraction: .95 }),
    'mobile-portrait-windowed': Object.freeze({ x: 12, top: 20, bottom: 20, fraction: .94 }),
    'mobile-portrait-fullscreen': Object.freeze({ x: 12, top: 18, bottom: 20, fraction: .96 }),
});

export const resolveAboutZenithProfile = ({ device, width, height, presentation }) =>
    [device, ...(device === 'mobile' ? [width >= height ? 'landscape' : 'portrait'] : []), presentation].join('-');

export function resolveAboutZenithBounds({ profile, width, height, layout, insets = {} }) {
    const p = profiles[profile];
    const x = Math.min(p.x, width * .12);
    const top = Math.min(p.top, height * .12);
    const bottom = Math.min(p.bottom, height * .12);
    const left = Math.max(x, insets.left ?? 0);
    const right = width - Math.max(x, insets.right ?? 0);
    const y0 = Math.max(top, insets.top ?? 0);
    const y1 = height - Math.max(bottom, insets.bottom ?? 0);
    const fraction = p.fraction * (layout === 'grid' ? .94 : 1);
    return { left, right, top: y0, bottom: y1, cx: (left + right) / 2,
        cy: (y0 + y1) / 2, fraction, width, height };
}

// For a clip-space center C and unscaled corner direction D, a projected edge
// imposes A(C + sD) >= 0. All constraints are linear in uniform scale s.
// This is independent of the *currently animated* Group scale, and has no
// iterative feedback, minimum multiplier or arbitrary overshoot.
const edgeVector = (p, edges) => [
    p.x - edges.left * p.w, edges.right * p.w - p.x,
    p.y - edges.bottom * p.w, edges.top * p.w - p.y,
    p.w,
];
const scaleLimit = (margin, direction) => direction < -1e-10 ? margin / -direction : Infinity;
export function fitAboutZenithScale({ center, directions, bounds }) {
    const edges = {
        left: bounds.left * 2 / bounds.width - 1,
        right: bounds.right * 2 / bounds.width - 1,
        top: 1 - bounds.top * 2 / bounds.height,
        bottom: 1 - bounds.bottom * 2 / bounds.height,
    };
    const margins = edgeVector(center, edges);
    const maximum = Math.min(...directions.flatMap(d =>
        edgeVector(d, edges).map((coefficient, i) => scaleLimit(margins[i], coefficient))));
    return Math.max(0, maximum * .998);
}

export const resolveAboutZenithScale = (maximum, fraction, custom = 1) =>
    Math.min(maximum, maximum * fraction * Math.max(1, custom));

// Rounded frame contour in local card coordinates. Same UV inset and radius
// as CardRail's authored frame texture, with a subpixel-safe 8 segments/corner.
export function roundedAboutFrameContour({ width, height, uv, cornerRel }) {
    const left = (uv.u0 - .5) * width, right = (uv.u1 - .5) * width;
    const bottom = (uv.v0 - .5) * height, top = (uv.v1 - .5) * height;
    const radius = Math.max(0, Math.min(Math.min(right - left, top - bottom) * .5,
        Math.min(width, height) * cornerRel));
    const corners = [
        [[right, top - radius], [right, top], [right - radius, top]],
        [[left + radius, top], [left, top], [left, top - radius]],
        [[left, bottom + radius], [left, bottom], [left + radius, bottom]],
        [[right - radius, bottom], [right, bottom], [right, bottom + radius]]
    ];
    return corners.flatMap(([a, b, c]) => Array.from({ length: 9 }, (_, segment) => {
        const t = segment / 8, u = 1 - t;
        return { x: u * u * a[0] + 2 * u * t * b[0] + t * t * c[0],
            y: u * u * a[1] + 2 * u * t * b[1] + t * t * c[1] };
    }));
}

// Clip coordinates are relative to the timeline element, not its scrollable
// children. A single compound even-odd path preserves outside hit testing.
const coord = n => Number(n.toFixed(1));
export function buildAboutTimelineClip(points, width, height) {
    const intersects = points.length >= 4 &&
        Math.max(...points.map(p => p.x)) > 0 && Math.min(...points.map(p => p.x)) < width &&
        Math.max(...points.map(p => p.y)) > 0 && Math.min(...points.map(p => p.y)) < height;
    const extent = Math.ceil(Math.max(width, height, ...points.flatMap(p => [Math.abs(p.x), Math.abs(p.y)])) + 2);
    const outer = `M${-extent} ${-extent} H${extent} V${extent} H${-extent} Z`;
    const hole = points.map((p, index) => `${index === 0 ? 'M' : 'L'}${coord(p.x)} ${coord(p.y)}`).join(' ');
    return intersects ? `path(evenodd, "${outer} ${hole} Z")` : '';
}
// #endregion
