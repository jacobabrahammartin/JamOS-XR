import { TETROMINO_ROTATION_STATES } from "../tetris/TetrisCore.js";
import { XetrisPlanner } from "../xetris/XetrisPlanner.js";
const STEP_SECONDS = 0.055;
const MAX_ATTEMPTS = 6;
export class AutoplayController {
    constructor() {
        this.activeValue = false;
        this.stepElapsed = 0;
        this.target = null;
        this.attemptsValue = 0;
        this.piecesPlacedValue = 0;
        this.lastDecisionScoreValue = 0;
    }
    get active() { return this.activeValue; }
    activate(core) {
        if (core.variant === "tetris" && core.mode !== "strict")
            core.setMode("strict");
        core.setAutoplayAssist(core.variant === "xetris");
        core.start();
        this.activeValue = true;
        this.stepElapsed = 0;
        this.target = null;
        this.attemptsValue = 1;
        this.piecesPlacedValue = 0;
        this.lastDecisionScoreValue = 0;
    }
    deactivate(core) {
        core === null || core === void 0 ? void 0 : core.setAutoplayAssist(false);
        this.activeValue = false;
        this.stepElapsed = 0;
        this.target = null;
    }
    update(core, deltaSeconds) {
        if (!this.activeValue)
            return [];
        if (core.state === "won") {
            this.deactivate(core);
            return [];
        }
        if (core.state === "game-over") {
            if (this.attemptsValue >= MAX_ATTEMPTS) {
                this.deactivate(core);
                return [];
            }
            this.attemptsValue += 1;
            core.start();
            this.target = null;
            return [];
        }
        if (core.state !== "playing" || !core.active)
            return [];
        this.stepElapsed += Math.max(0, Math.min(deltaSeconds, 0.1));
        if (this.stepElapsed < STEP_SECONDS)
            return [];
        this.stepElapsed = 0;
        const active = core.active;
        if (!this.target || this.target.type !== active.type) {
            this.target = this.choosePlacement(core);
            this.lastDecisionScoreValue = this.target.score;
        }
        if (active.rotation !== this.target.rotation) {
            const clockwiseDistance = (this.target.rotation - active.rotation + 4) % 4;
            const direction = clockwiseDistance === 3 ? -1 : 1;
            return [{ type: "ROTATE", direction, source: "right" }];
        }
        if (active.x !== this.target.x) {
            const direction = active.x < this.target.x ? 1 : -1;
            return [{ type: "MOVE", direction, source: "left" }];
        }
        this.target = null;
        this.piecesPlacedValue += 1;
        return [{ type: "HARD_DROP", source: "right" }];
    }
    getDiagnostics() {
        return {
            active: this.activeValue,
            attempts: this.attemptsValue,
            piecesPlaced: this.piecesPlacedValue,
            target: this.target ? `${this.target.type} R${this.target.rotation} X${this.target.x}` : "NONE",
            lastDecisionScore: this.lastDecisionScoreValue,
        };
    }
    choosePlacement(core) {
        var _a, _b;
        const active = core.active;
        if (!active)
            throw new Error("Autoplay requested a placement without an active piece");
        if (core.variant === "xetris") {
            if (core.autoplayAssist && active.type === "O") {
                const heights = Array.from({ length: core.columns }, (_, column) => {
                    var _a;
                    for (let row = 0; row < core.rows; row += 1)
                        if ((_a = core.board[row]) === null || _a === void 0 ? void 0 : _a[column])
                            return core.rows - row;
                    return 0;
                });
                let bestX = 0;
                let bestHeight = Number.POSITIVE_INFINITY;
                const pairOrder = [0, 2, 6, 8, 4].filter((x) => x <= core.columns - 2);
                for (const x of pairOrder) {
                    const height = Math.max((_a = heights[x]) !== null && _a !== void 0 ? _a : 0, (_b = heights[x + 1]) !== null && _b !== void 0 ? _b : 0);
                    if (height < bestHeight) {
                        bestHeight = height;
                        bestX = x;
                    }
                }
                return { type: active.type, rotation: 0, x: bestX, score: bestHeight };
            }
            const placement = XetrisPlanner.chooseBestPlacement(core.board, active.type);
            return placement
                ? { type: active.type, rotation: placement.rotation, x: placement.x, score: -placement.score }
                : { type: active.type, rotation: active.rotation, x: active.x, score: Number.POSITIVE_INFINITY };
        }
        let best = null;
        const seenStates = new Set();
        for (let rotation = 0; rotation < 4; rotation += 1) {
            const state = TETROMINO_ROTATION_STATES[active.type][rotation];
            const stateKey = state.map((cell) => `${cell.x},${cell.y}`).sort().join("|");
            if (seenStates.has(stateKey))
                continue;
            seenStates.add(stateKey);
            for (let x = -4; x < core.columns + 4; x += 1) {
                const simulated = this.simulate(core.board, core.columns, core.rows, active.type, rotation, x);
                if (!simulated)
                    continue;
                const score = this.evaluate(simulated, core.columns, core.rows);
                if (!best || score < best.score - 1e-9 || (Math.abs(score - best.score) < 1e-9 && (rotation < best.rotation || (rotation === best.rotation && x < best.x)))) {
                    best = { type: active.type, rotation: rotation, x, score };
                }
            }
        }
        if (!best)
            return { type: active.type, rotation: active.rotation, x: active.x, score: Number.POSITIVE_INFINITY };
        return best;
    }
    simulate(sourceBoard, columns, rows, type, rotation, x) {
        const cells = TETROMINO_ROTATION_STATES[type][rotation];
        let y = -4;
        if (this.collides(sourceBoard, columns, rows, type, rotation, x, y))
            return null;
        while (!this.collides(sourceBoard, columns, rows, type, rotation, x, y + 1))
            y += 1;
        const absolute = cells.map((cell) => ({ x: x + cell.x, y: y + cell.y }));
        if (absolute.some((cell) => cell.x < 0 || cell.x >= columns || cell.y < 0 || cell.y >= rows))
            return null;
        const board = sourceBoard.map((row) => [...row]);
        for (const cell of absolute)
            board[cell.y][cell.x] = type;
        const completedRows = [];
        for (let row = 0; row < rows; row += 1)
            if (board[row].every(Boolean))
                completedRows.push(row);
        const erodedCells = absolute.filter((cell) => completedRows.includes(cell.y)).length * completedRows.length;
        for (let index = completedRows.length - 1; index >= 0; index -= 1)
            board.splice(completedRows[index], 1);
        while (board.length < rows)
            board.unshift(Array.from({ length: columns }, () => null));
        return { board, landingY: y, clearedLines: completedRows.length, erodedCells };
    }
    collides(board, columns, rows, type, rotation, x, y) {
        var _a;
        for (const cell of TETROMINO_ROTATION_STATES[type][rotation]) {
            const column = x + cell.x;
            const row = y + cell.y;
            if (column < 0 || column >= columns || row >= rows)
                return true;
            if (row >= 0 && ((_a = board[row]) === null || _a === void 0 ? void 0 : _a[column]))
                return true;
        }
        return false;
    }
    evaluate(simulation, columns, rows) {
        const board = simulation.board;
        let holes = 0;
        let rowTransitions = 0;
        let columnTransitions = 0;
        let wells = 0;
        for (let row = 0; row < rows; row += 1) {
            let previousFilled = true;
            for (let column = 0; column < columns; column += 1) {
                const filled = Boolean(board[row][column]);
                if (filled !== previousFilled)
                    rowTransitions += 1;
                previousFilled = filled;
            }
            if (!previousFilled)
                rowTransitions += 1;
        }
        for (let column = 0; column < columns; column += 1) {
            let previousFilled = true;
            let encounteredBlock = false;
            for (let row = 0; row < rows; row += 1) {
                const filled = Boolean(board[row][column]);
                if (filled !== previousFilled)
                    columnTransitions += 1;
                previousFilled = filled;
                if (filled)
                    encounteredBlock = true;
                else if (encounteredBlock)
                    holes += 1;
            }
            if (!previousFilled)
                columnTransitions += 1;
        }
        for (let column = 0; column < columns; column += 1) {
            let depth = 0;
            for (let row = 0; row < rows; row += 1) {
                const filled = Boolean(board[row][column]);
                const leftFilled = column === 0 || Boolean(board[row][column - 1]);
                const rightFilled = column === columns - 1 || Boolean(board[row][column + 1]);
                if (!filled && leftFilled && rightFilled) {
                    depth += 1;
                    wells += depth;
                }
                else {
                    depth = 0;
                }
            }
        }
        const landingHeight = rows - simulation.landingY;
        return (4.500158825082766 * landingHeight
            - 3.418126810139269 * simulation.erodedCells
            + 3.2178882868487753 * rowTransitions
            + 9.348695305445199 * columnTransitions
            + 7.899265427351652 * holes
            + 3.385597224726362 * wells
            - 1.25 * simulation.clearedLines);
    }
}
