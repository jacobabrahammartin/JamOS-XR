// PASS69.437 — persistent, data-only Spatial Card layout guide authority.
//
// The production guide field intentionally renders nothing. It keeps one pooled
// set of guide descriptors alive across Rail/Grid layout changes so the same
// conceptual support system can morph roles instead of being destroyed and
// respawned:
//   Rail -> top support / master center / bottom support (shared arc family)
//   Grid -> one flat master row guide per active row
//
// Card center placement remains owned by the existing Rail/Grid resolvers. This
// module owns only the shared surface-conformance state and guide semantics.

export const SPATIAL_CARD_GUIDE_MODE = Object.freeze({
    RAIL: 'rail',
    GRID: 'grid',
    TRANSITION: 'transition',
});

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (edge0, edge1, value) => {
    const denom = Math.max(1e-6, edge1 - edge0);
    const x = clamp01((value - edge0) / denom);
    return x * x * (3 - 2 * x);
};

export function resolveSpatialCardSurfaceMorph(fromLayout, toLayout, progress) {
    const p = clamp01(progress);
    if (fromLayout === 'rail' && toLayout === 'grid')
        return 1 - smoothstep(0.05, 0.62, p);
    if (fromLayout === 'grid' && toLayout === 'rail')
        return smoothstep(0.38, 0.95, p);
    return toLayout === 'rail' ? 1 : 0;
}

function createGuideRuntime(index) {
    return {
        index,
        active: false,
        role: 'inactive',
        y: 0,
        z: 0,
        radius: 0,
        curvature: 0,
        weight: 0,
    };
}

export class SpatialCardLayoutGuideField {
    constructor() {
        this.mode = SPATIAL_CARD_GUIDE_MODE.RAIL;
        this.guides = [];
        this.activeGuideCount = 0;
        this.surfaceMorph = 1;
        this.railRadius = 1.34;
        this.railCurvature = 0.45;
        this.cardHeight = 0.275;
        this.gridRowYs = [];
        this.transition = null;
        this.ensureCapacity(3);
    }

    ensureCapacity(count) {
        const target = Math.max(0, Math.floor(Number(count) || 0));
        while (this.guides.length < target)
            this.guides.push(createGuideRuntime(this.guides.length));
        return this.guides.length;
    }

    deactivateAll() {
        for (let i = 0; i < this.guides.length; i += 1) {
            const guide = this.guides[i];
            guide.active = false;
            guide.role = 'inactive';
            guide.weight = 0;
        }
        this.activeGuideCount = 0;
    }

    configureRail({ geometry, cardHeight } = {}) {
        this.mode = SPATIAL_CARD_GUIDE_MODE.RAIL;
        this.transition = null;
        this.surfaceMorph = 1;
        this.railRadius = Math.max(0.0001, Number(geometry?.radius) || this.railRadius || 1.34);
        this.railCurvature = clamp01(Number(geometry?.curvature ?? this.railCurvature ?? 0.45));
        this.cardHeight = Math.max(0.001, Number(cardHeight) || this.cardHeight || 0.275);
        this.ensureCapacity(3);
        this.deactivateAll();
        const offsets = [this.cardHeight * 0.5, 0, -this.cardHeight * 0.5];
        const roles = ['rail-top-support', 'rail-master-center', 'rail-bottom-support'];
        for (let i = 0; i < 3; i += 1) {
            const guide = this.guides[i];
            guide.active = true;
            guide.role = roles[i];
            guide.y = offsets[i];
            guide.z = 0;
            guide.radius = this.railRadius;
            guide.curvature = this.railCurvature;
            guide.weight = 1;
        }
        this.activeGuideCount = 3;
        return this;
    }

    configureGrid({ layout } = {}) {
        this.mode = SPATIAL_CARD_GUIDE_MODE.GRID;
        this.transition = null;
        this.surfaceMorph = 0;
        const rows = Array.isArray(layout?.rows) ? layout.rows : [];
        const cells = Array.isArray(layout?.cells) ? layout.cells : [];
        const rowCount = Math.max(1, Number(layout?.rowCount) || rows.length || 1);
        this.ensureCapacity(rowCount);
        this.deactivateAll();
        this.gridRowYs.length = rowCount;
        for (let row = 0; row < rowCount; row += 1) {
            let y = 0;
            const rowRecord = rows[row];
            if (rowRecord?.indices?.length) {
                const firstIndex = rowRecord.indices[0];
                y = Number(cells[firstIndex]?.localY ?? cells[firstIndex]?.position?.[1]) || 0;
            }
            this.gridRowYs[row] = y;
            const guide = this.guides[row];
            guide.active = true;
            guide.role = `grid-row-${row}-master`;
            guide.y = y;
            guide.z = Number(layout?.frontZ) || 0;
            guide.radius = 0;
            guide.curvature = 0;
            guide.weight = 1;
        }
        this.activeGuideCount = rowCount;
        return this;
    }

    beginTransition({ fromLayout, toLayout, railGeometry, gridLayout, cardHeight } = {}) {
        const rowCount = Math.max(1, Number(gridLayout?.rowCount) || gridLayout?.rows?.length || 1);
        this.ensureCapacity(Math.max(3, rowCount));
        this.railRadius = Math.max(0.0001, Number(railGeometry?.radius) || this.railRadius || 1.34);
        this.railCurvature = clamp01(Number(railGeometry?.curvature ?? this.railCurvature ?? 0.45));
        this.cardHeight = Math.max(0.001, Number(cardHeight) || this.cardHeight || 0.275);
        this.gridRowYs.length = rowCount;
        const cells = Array.isArray(gridLayout?.cells) ? gridLayout.cells : [];
        const rows = Array.isArray(gridLayout?.rows) ? gridLayout.rows : [];
        for (let row = 0; row < rowCount; row += 1) {
            const firstIndex = rows[row]?.indices?.[0];
            this.gridRowYs[row] = Number(cells[firstIndex]?.localY ?? cells[firstIndex]?.position?.[1]) || 0;
        }
        this.mode = SPATIAL_CARD_GUIDE_MODE.TRANSITION;
        this.transition = {
            fromLayout: fromLayout === 'grid' ? 'grid' : 'rail',
            toLayout: toLayout === 'grid' ? 'grid' : 'rail',
            rowCount,
        };
        this.updateTransition(0);
        return this;
    }

    updateTransition(progress) {
        if (!this.transition)
            return this.surfaceMorph;
        const p = clamp01(progress);
        const { fromLayout, toLayout, rowCount } = this.transition;
        const railToGrid = fromLayout === 'rail' && toLayout === 'grid';
        const morph = resolveSpatialCardSurfaceMorph(fromLayout, toLayout, p);
        this.surfaceMorph = morph;
        const guideProgress = railToGrid ? 1 - morph : morph;
        this.deactivateAll();
        const count = Math.max(3, rowCount);
        this.ensureCapacity(count);
        const railYs = [this.cardHeight * 0.5, 0, -this.cardHeight * 0.5];
        for (let i = 0; i < count; i += 1) {
            const guide = this.guides[i];
            const railY = railYs[Math.min(i, 2)] ?? 0;
            const gridY = this.gridRowYs[Math.min(i, Math.max(0, rowCount - 1))] ?? 0;
            guide.active = i < Math.max(3, rowCount);
            guide.role = `transition-guide-${i}`;
            guide.y = lerp(railY, gridY, guideProgress);
            guide.z = 0;
            guide.radius = this.railRadius;
            guide.curvature = this.railCurvature * morph;
            if (i < Math.min(3, rowCount))
                guide.weight = 1;
            else if (i < 3)
                guide.weight = morph;
            else
                guide.weight = 1 - morph;
        }
        this.activeGuideCount = count;
        return morph;
    }

    getSurfaceState() {
        return {
            mode: this.mode,
            surfaceMorph: this.surfaceMorph,
            railRadius: this.railRadius,
            railCurvature: this.railCurvature,
            activeGuideCount: this.activeGuideCount,
        };
    }

    getDiagnosticSnapshot() {
        return Object.freeze({
            mode: this.mode,
            surfaceMorph: this.surfaceMorph,
            railRadius: this.railRadius,
            railCurvature: this.railCurvature,
            activeGuideCount: this.activeGuideCount,
            guides: Object.freeze(this.guides.slice(0, this.activeGuideCount).map((guide) => Object.freeze({
                index: guide.index,
                active: guide.active,
                role: guide.role,
                y: guide.y,
                z: guide.z,
                radius: guide.radius,
                curvature: guide.curvature,
                weight: guide.weight,
            }))),
            policy: 'persistent-data-only-guide-pool-rail-supports-to-flat-grid-row-masters',
        });
    }
}
