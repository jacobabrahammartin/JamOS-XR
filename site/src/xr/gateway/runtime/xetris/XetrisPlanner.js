import { PIECE_TYPES } from "../config.js";
import { TETROMINO_ROTATION_STATES } from "../tetris/TetrominoData.js";
const TYPE_ORDER = Object.freeze({ I: 0, O: 1, T: 2, J: 3, L: 4, S: 5, Z: 6 });
export class XetrisPlanner {
    static countHoles(board) {
        var _a, _b, _c;
        let holes = 0;
        const rows = board.length;
        const columns = (_b = (_a = board[0]) === null || _a === void 0 ? void 0 : _a.length) !== null && _b !== void 0 ? _b : 0;
        for (let column = 0; column < columns; column += 1) {
            let encountered = false;
            for (let row = 0; row < rows; row += 1) {
                if ((_c = board[row]) === null || _c === void 0 ? void 0 : _c[column])
                    encountered = true;
                else if (encountered)
                    holes += 1;
            }
        }
        return holes;
    }
    static findValleys(board) {
        var _a, _b, _c, _d;
        const rows = board.length;
        const columns = (_b = (_a = board[0]) === null || _a === void 0 ? void 0 : _a.length) !== null && _b !== void 0 ? _b : 0;
        const heights = Array.from({ length: columns }, (_, column) => {
            var _a;
            for (let row = 0; row < rows; row += 1) {
                if ((_a = board[row]) === null || _a === void 0 ? void 0 : _a[column])
                    return rows - row;
            }
            return 0;
        });
        const minimum = Math.min(...heights);
        const valleys = [];
        let start = -1;
        for (let column = 0; column <= columns; column += 1) {
            const isMinimum = column < columns && heights[column] === minimum;
            if (isMinimum && start < 0)
                start = column;
            if ((!isMinimum || column === columns) && start >= 0) {
                const end = column - 1;
                const left = start > 0 ? ((_c = heights[start - 1]) !== null && _c !== void 0 ? _c : minimum) : minimum;
                const right = end < columns - 1 ? ((_d = heights[end + 1]) !== null && _d !== void 0 ? _d : minimum) : minimum;
                valleys.push({
                    startColumn: start,
                    endColumn: end,
                    width: end - start + 1,
                    depth: Math.max(0, Math.min(left, right) - minimum),
                });
                start = -1;
            }
        }
        return valleys.sort((a, b) => b.width - a.width || b.depth - a.depth || a.startColumn - b.startColumn);
    }
    static planQueue(board, count = 3) {
        var _a;
        let simulated = board.map((row) => [...row]);
        const queue = [];
        for (let index = 0; index < count; index += 1) {
            let best = null;
            const preferences = this.preferenceBonuses(simulated);
            for (const type of PIECE_TYPES) {
                const placement = this.chooseBestPlacement(simulated, type);
                if (!placement)
                    continue;
                const score = placement.score + ((_a = preferences[type]) !== null && _a !== void 0 ? _a : 0);
                const candidate = { ...placement, score };
                if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) <= 1e-9 && TYPE_ORDER[type] < TYPE_ORDER[best.type])) {
                    best = candidate;
                }
            }
            if (!best) {
                queue.push(PIECE_TYPES[index % PIECE_TYPES.length]);
                continue;
            }
            queue.push(best.type);
            simulated = best.board.map((row) => [...row]);
        }
        return queue;
    }
    static chooseBestPlacement(board, type) {
        var _a, _b;
        const rows = board.length;
        const columns = (_b = (_a = board[0]) === null || _a === void 0 ? void 0 : _a.length) !== null && _b !== void 0 ? _b : 0;
        let best = null;
        const seen = new Set();
        for (let rotation = 0; rotation < 4; rotation += 1) {
            const state = TETROMINO_ROTATION_STATES[type][rotation];
            const signature = state.map((cell) => `${cell.x},${cell.y}`).sort().join("|");
            if (seen.has(signature))
                continue;
            seen.add(signature);
            for (let x = -3; x < columns + 3; x += 1) {
                let y = -3;
                if (this.collides(board, type, rotation, x, y))
                    continue;
                while (!this.collides(board, type, rotation, x, y + 1))
                    y += 1;
                const cells = state.map((cell) => ({ x: x + cell.x, y: y + cell.y }));
                if (cells.some((cell) => cell.x < 0 || cell.x >= columns || cell.y < 0 || cell.y >= rows))
                    continue;
                const next = board.map((row) => [...row]);
                for (const cell of cells)
                    next[cell.y][cell.x] = type;
                const metrics = this.evaluateBoard(next, cells);
                const score = this.scoreMetrics(metrics);
                const candidate = {
                    type,
                    rotation: rotation,
                    x,
                    y,
                    score,
                    holes: metrics.holes,
                    deepHoles: metrics.deepHoles,
                    completedRows: metrics.completedRows,
                    board: next,
                };
                if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) <= 1e-9 && (rotation < best.rotation || (rotation === best.rotation && x < best.x)))) {
                    best = candidate;
                }
            }
        }
        return best;
    }
    static collides(board, type, rotation, x, y) {
        var _a, _b, _c;
        const rows = board.length;
        const columns = (_b = (_a = board[0]) === null || _a === void 0 ? void 0 : _a.length) !== null && _b !== void 0 ? _b : 0;
        for (const cell of TETROMINO_ROTATION_STATES[type][rotation]) {
            const column = x + cell.x;
            const row = y + cell.y;
            if (column < 0 || column >= columns || row >= rows)
                return true;
            if (row >= 0 && ((_c = board[row]) === null || _c === void 0 ? void 0 : _c[column]))
                return true;
        }
        return false;
    }
    static evaluateBoard(board, placedCells) {
        var _a, _b, _c, _d, _e, _f, _g, _h;
        const rows = board.length;
        const columns = (_b = (_a = board[0]) === null || _a === void 0 ? void 0 : _a.length) !== null && _b !== void 0 ? _b : 0;
        const heights = Array.from({ length: columns }, () => 0);
        let holes = 0;
        let deepHoles = 0;
        let aggregateHeight = 0;
        let maximumHeight = 0;
        let filledCells = 0;
        let completedRows = 0;
        let contactArea = 0;
        for (let row = 0; row < rows; row += 1) {
            if ((_c = board[row]) === null || _c === void 0 ? void 0 : _c.every(Boolean))
                completedRows += 1;
            for (let column = 0; column < columns; column += 1)
                if ((_d = board[row]) === null || _d === void 0 ? void 0 : _d[column])
                    filledCells += 1;
        }
        for (let column = 0; column < columns; column += 1) {
            let firstOccupied = -1;
            for (let row = 0; row < rows; row += 1) {
                if ((_e = board[row]) === null || _e === void 0 ? void 0 : _e[column]) {
                    if (firstOccupied < 0)
                        firstOccupied = row;
                }
                else if (firstOccupied >= 0) {
                    holes += 1;
                    if (row - firstOccupied >= 3)
                        deepHoles += 1;
                }
            }
            const height = firstOccupied < 0 ? 0 : rows - firstOccupied;
            heights[column] = height;
            aggregateHeight += height;
            maximumHeight = Math.max(maximumHeight, height);
        }
        let bumpiness = 0;
        for (let column = 0; column < columns - 1; column += 1)
            bumpiness += Math.abs(((_f = heights[column]) !== null && _f !== void 0 ? _f : 0) - ((_g = heights[column + 1]) !== null && _g !== void 0 ? _g : 0));
        for (const cell of placedCells) {
            const neighbors = [[-1, 0], [1, 0], [0, 1], [0, -1]];
            for (const [dx, dy] of neighbors) {
                const x = cell.x + dx;
                const y = cell.y + dy;
                if (x < 0 || x >= columns || y >= rows)
                    contactArea += 1;
                else if (y >= 0 && ((_h = board[y]) === null || _h === void 0 ? void 0 : _h[x]))
                    contactArea += 1;
            }
        }
        return { holes, deepHoles, aggregateHeight, maximumHeight, filledCells, completedRows, contactArea, bumpiness };
    }
    static scoreMetrics(metrics) {
        const fillRatio = metrics.filledCells / 200;
        const lateFillReward = fillRatio > 0.65 ? metrics.filledCells * 180 : metrics.filledCells * 35;
        return (metrics.completedRows * 20000
            + metrics.contactArea * 120
            + lateFillReward
            - metrics.holes * 50000
            - metrics.deepHoles * 80000
            - metrics.bumpiness * 450
            - Math.max(0, metrics.maximumHeight - 16) * 20000
            - Math.max(0, metrics.aggregateHeight - 170) * 800);
    }
    static preferenceBonuses(board) {
        const bonus = { I: 0, J: 0, L: 0, O: 0, S: 0, T: 0, Z: 0 };
        const valley = this.findValleys(board)[0];
        if (!valley)
            return bonus;
        if (valley.width >= 4)
            bonus.I += 7500;
        else if (valley.width === 3) {
            bonus.T += 6000;
            bonus.J += 5000;
            bonus.L += 5000;
        }
        else if (valley.width === 2) {
            bonus.O += 7000;
            bonus.S += 3000;
            bonus.Z += 3000;
        }
        else {
            bonus.J += 2500;
            bonus.L += 2500;
            bonus.T += 2000;
            bonus.S += 1500;
            bonus.Z += 1500;
        }
        return bonus;
    }
}
