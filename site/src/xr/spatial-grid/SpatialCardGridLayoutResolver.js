import { buildXRGridTopology, getXRGridNeighbor } from "../XRGridNavigationTopology.js";

// PASS69.437 — Spatial Grid is the flat counterpart to the track-conforming
// Spatial Rail. Grid topology/centering/navigation remain unchanged, but row
// positions now resolve on flat master row guides and card faces remain identity
// quaternions. The persistent guide field morphs Rail support arcs into these
// flat row masters during the existing center-stack transition.
export const SPATIAL_CARD_GRID_PROFILE = Object.freeze({
    columns: 4,
    rowArcCurvature: 0,
    rowArcDirection: 1,
    rowArcRadiusMeters: 2.20,
    horizontalStrideScale: 0.66,
    verticalStrideScale: 0.78,
    minimumHorizontalGapMeters: 0.035,
    minimumVerticalGapMeters: 0.045,
    centerStackHalfGapMeters: 0.020,
    centerStackDepthStepMeters: 0.006,
});

const safeNumber = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function resolveSpatialCardGridMetrics(style, options = {}) {
    const cardWidth = Math.max(0.001, safeNumber(style?.cardWidth, 0.44));
    const cardHeight = Math.max(0.001, safeNumber(style?.cardHeight, 0.275));
    const cardScale = Math.max(0.01, safeNumber(options.cardScale, 0.72));
    const columns = Math.max(1, Math.floor(safeNumber(options.columns ?? style?.gridColumns, SPATIAL_CARD_GRID_PROFILE.columns)));
    const authoredStrideX = Math.max(0.001, safeNumber(style?.gridStrideX, 0.64));
    const authoredStrideY = Math.max(0.001, safeNumber(style?.gridStrideY, 0.40));
    const strideX = Math.max(
        cardWidth * cardScale + SPATIAL_CARD_GRID_PROFILE.minimumHorizontalGapMeters,
        authoredStrideX * SPATIAL_CARD_GRID_PROFILE.horizontalStrideScale,
    );
    const strideY = Math.max(
        cardHeight * cardScale + SPATIAL_CARD_GRID_PROFILE.minimumVerticalGapMeters,
        authoredStrideY * SPATIAL_CARD_GRID_PROFILE.verticalStrideScale,
    );
    return Object.freeze({ cardWidth, cardHeight, cardScale, columns, strideX, strideY });
}

/**
 * Resolve the compact flat Spatial Grid. Topology still owns centered short rows
 * (4/1 for five cards, 4/4/2 for ten cards); only the obsolete row-arc positional
 * bend is removed. Each row is now a true flat master guide.
 */
export function resolveSpatialCardGridLayout(style, cardCountInput, options = {}) {
    const cardCount = Math.max(0, Math.floor(safeNumber(cardCountInput, 0)));
    const metrics = resolveSpatialCardGridMetrics(style, options);
    const topology = buildXRGridTopology(cardCount, metrics.columns, metrics.strideX, metrics.strideY);
    const frontZ = safeNumber(options.frontZ ?? style?.gridFrontZ, -0.22);
    const rowDepthStep = safeNumber(options.rowDepthStep ?? style?.gridRowDepthStep, 0);
    const cells = topology.cells.map((cell) => {
        const x = cell.localX;
        const y = cell.localY;
        const z = frontZ + cell.row * rowDepthStep;
        return Object.freeze({
            index: cell.index,
            row: cell.row,
            column: cell.column,
            localX: x,
            localY: y,
            localZ: z,
            trackPosition: 0,
            position: Object.freeze([x, y, z]),
            quaternion: Object.freeze([0, 0, 0, 1]),
            neighbors: cell.neighbors,
        });
    });
    const rows = topology.cellsByRow.map((rowCells, row) => Object.freeze({
        row,
        count: rowCells.length,
        indices: Object.freeze(rowCells.map((cell) => cell.index)),
    }));
    return Object.freeze({
        cardCount,
        columns: metrics.columns,
        rowCount: topology.rows,
        strideX: metrics.strideX,
        strideY: metrics.strideY,
        radius: 0,
        curvature: 0,
        direction: 0,
        frontZ,
        topology,
        cells: Object.freeze(cells),
        rows: Object.freeze(rows),
        policy: 'flat-row-master-guides-flat-card-faces-centered-short-rows',
    });
}

export function getSpatialCardGridNeighbor(layout, index, direction) {
    return getXRGridNeighbor(layout?.topology, index, direction);
}

/**
 * Physical transition center is count-derived, never spotlight-derived.
 * Odd counts stack on the one center card. Even counts stack on the seam
 * between the two center cards so left/right ordering cannot cross over.
 */
export function resolveSpatialCardCenterStackLayout(style, cardCountInput, options = {}) {
    const cardCount = Math.max(0, Math.floor(safeNumber(cardCountInput, 0)));
    const deckHalfGap = Math.max(0.002, safeNumber(options.centerStackHalfGapMeters, SPATIAL_CARD_GRID_PROFILE.centerStackHalfGapMeters));
    const depthStep = Math.max(0, safeNumber(options.centerStackDepthStepMeters, SPATIAL_CARD_GRID_PROFILE.centerStackDepthStepMeters));
    const centerZ = safeNumber(options.centerZ ?? style?.gridFrontZ, -0.22);
    const odd = (cardCount % 2) === 1;
    const centerIndex = odd ? Math.floor(cardCount / 2) : -1;
    const leftCenterIndex = odd ? centerIndex : Math.max(0, cardCount / 2 - 1);
    const rightCenterIndex = odd ? centerIndex : Math.min(Math.max(0, cardCount - 1), cardCount / 2);
    const cells = [];
    for (let index = 0; index < cardCount; index += 1) {
        let x = 0;
        let distance = 0;
        let side = 'center';
        if (!odd) {
            const left = index <= leftCenterIndex;
            side = left ? 'left' : 'right';
            x = left ? -deckHalfGap : deckHalfGap;
            distance = left ? leftCenterIndex - index : index - rightCenterIndex;
        }
        else {
            side = index < centerIndex ? 'left' : index > centerIndex ? 'right' : 'center';
            distance = Math.abs(index - centerIndex);
        }
        cells.push(Object.freeze({
            index,
            side,
            distance,
            position: Object.freeze([x, 0, centerZ + distance * depthStep]),
            quaternion: Object.freeze([0, 0, 0, 1]),
        }));
    }
    return Object.freeze({
        kind: odd ? 'single-center' : 'dual-center-seam',
        cardCount,
        centerIndex,
        leftCenterIndex,
        rightCenterIndex,
        centerX: 0,
        cells: Object.freeze(cells),
        policy: 'natural-count-center-independent-of-semantic-spotlight',
    });
}
