function nearestCellByX(source, candidates) {
    let best = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const candidate of candidates) {
        const distance = Math.abs(candidate.localX - source.localX);
        if (distance < bestDistance || (distance === bestDistance && best != null && candidate.index < best.index)) {
            best = candidate;
            bestDistance = distance;
        }
    }
    return best;
}
export function buildXRGridTopology(cardCountInput, columnsInput, strideXInput = 1, strideYInput = 1) {
    const cardCount = Math.max(0, Math.floor(Number.isFinite(cardCountInput) ? cardCountInput : 0));
    const columns = Math.max(1, Math.floor(Number.isFinite(columnsInput) ? columnsInput : 1));
    const strideX = Number.isFinite(strideXInput) ? strideXInput : 1;
    const strideY = Number.isFinite(strideYInput) ? strideYInput : 1;
    const rows = cardCount > 0 ? Math.ceil(cardCount / columns) : 0;
    const mutableCells = [];
    const cellsByRow = [];
    for (let row = 0; row < rows; row++) {
        const rowStart = row * columns;
        const countInRow = Math.min(columns, cardCount - rowStart);
        const rowCells = [];
        for (let column = 0; column < countInRow; column++) {
            const index = rowStart + column;
            const centeredColumn = column - (countInRow - 1) * 0.5;
            const cell = {
                index,
                row,
                column,
                localX: centeredColumn * strideX,
                localY: -row * strideY,
                localZ: 0,
                neighbors: {},
            };
            mutableCells.push(cell);
            rowCells.push(cell);
        }
        cellsByRow.push(rowCells);
    }
    for (let row = 0; row < cellsByRow.length; row++) {
        const rowCells = cellsByRow[row];
        const upperRow = cellsByRow[row - 1] ?? null;
        const lowerRow = cellsByRow[row + 1] ?? null;
        for (let position = 0; position < rowCells.length; position++) {
            const cell = rowCells[position];
            const left = rowCells[position - 1];
            const right = rowCells[position + 1];
            const up = upperRow ? nearestCellByX(cell, upperRow) : null;
            const down = lowerRow ? nearestCellByX(cell, lowerRow) : null;
            if (left)
                cell.neighbors.left = left.index;
            if (right)
                cell.neighbors.right = right.index;
            if (up)
                cell.neighbors.up = up.index;
            if (down)
                cell.neighbors.down = down.index;
            Object.freeze(cell.neighbors);
            Object.freeze(cell);
        }
        Object.freeze(rowCells);
    }
    return Object.freeze({
        cardCount,
        columns,
        rows,
        strideX,
        strideY,
        cells: Object.freeze(mutableCells.slice()),
        cellsByRow: Object.freeze(cellsByRow.slice()),
    });
}
export function getXRGridNeighbor(topology, index, direction) {
    const cell = topology.cells[index];
    const destination = cell?.neighbors[direction];
    return Number.isInteger(destination) ? Number(destination) : null;
}
export function resolveXRGridViewportWindow(rowInput, totalRowsInput, visibleRowsInput, currentFirstVisibleRowInput = 0) {
    const totalRows = Math.max(0, Math.floor(Number.isFinite(totalRowsInput) ? totalRowsInput : 0));
    const visibleRows = Math.max(1, Math.floor(Number.isFinite(visibleRowsInput) ? visibleRowsInput : 1));
    const maxFirst = Math.max(0, totalRows - visibleRows);
    const row = Math.max(0, Math.min(Math.max(0, totalRows - 1), Math.floor(Number.isFinite(rowInput) ? rowInput : 0)));
    let first = Math.max(0, Math.min(maxFirst, Math.floor(Number.isFinite(currentFirstVisibleRowInput) ? currentFirstVisibleRowInput : 0)));
    const last = first + visibleRows - 1;
    if (row < first)
        first = row;
    else if (row > last)
        first = row - visibleRows + 1;
    first = Math.max(0, Math.min(maxFirst, first));
    return Object.freeze({ firstVisibleRow: first, lastVisibleRow: Math.min(Math.max(0, totalRows - 1), first + visibleRows - 1) });
}
/**
 * Resolves the rolling viewport used by the immersive XR grid presenter.
 *
 * Once there is room above the focused row, the focused row stays in the
 * second visible lane. Every additional vertical navigation step therefore
 * advances the board by exactly one row. At the beginning/end of the grid the
 * window clamps naturally, and upward navigation is the exact inverse.
 */
export function resolveXRGridRollingViewportWindow(rowInput, totalRowsInput, visibleRowsInput) {
    const totalRows = Math.max(0, Math.floor(Number.isFinite(totalRowsInput) ? totalRowsInput : 0));
    const visibleRows = Math.max(1, Math.floor(Number.isFinite(visibleRowsInput) ? visibleRowsInput : 1));
    const maxFirst = Math.max(0, totalRows - visibleRows);
    const row = Math.max(0, Math.min(Math.max(0, totalRows - 1), Math.floor(Number.isFinite(rowInput) ? rowInput : 0)));
    const focusLane = visibleRows > 1 ? 1 : 0;
    const first = Math.max(0, Math.min(maxFirst, row - focusLane));
    return Object.freeze({
        firstVisibleRow: first,
        lastVisibleRow: Math.min(Math.max(0, totalRows - 1), first + visibleRows - 1),
    });
}
