import { DEFAULT_GAME_MODE, DEFAULT_GAMEPLAY_VARIANT, GAME_MODES, PIECE_TYPES, VARIANT_CONFIG, } from "../config.js";
import { XetrisPlanner } from "../xetris/XetrisPlanner.js";
import { I_KICKS, JLSTZ_KICKS, TETROMINO_ROTATION_STATES } from "./TetrominoData.js";
export { TETROMINO_ROTATION_STATES } from "./TetrominoData.js";
export class TetrisCore {
    constructor(columns = 10, rows = 20, random = Math.random) {
        this.queue = [];
        this.bag = [];
        this.activeData = null;
        this.heldData = null;
        this.canHold = true;
        this.gravityElapsed = 0;
        this.lockElapsed = 0;
        this.lockResetCount = 0;
        this.maxLockResets = 15;
        this.lockDelaySeconds = 0.5;
        this.revisionValue = 0;
        this.stateValue = "idle";
        this.linesValue = 0;
        this.scoreValue = 0;
        this.elapsedValue = 0;
        this.levelValue = 1;
        this.modeValue = DEFAULT_GAME_MODE;
        this.variantValue = DEFAULT_GAMEPLAY_VARIANT;
        this.outcomeValue = "none";
        this.verifiedRowsValue = new Set();
        this.recentlyVerifiedRowsValue = [];
        this.verificationRevisionValue = 0;
        this.holeCountValue = 0;
        this.filledCellsValue = 0;
        this.autoplayAssistValue = false;
        this.presentationEventsValue = [];
        this.columns = columns;
        this.rows = rows;
        this.random = random;
        this.boardData = this.createEmptyBoard();
        this.ensureQueue();
    }
    get board() { return this.boardData; }
    get active() { return this.activeData; }
    get held() { return this.heldData; }
    get next() { return this.queue.slice(0, 3); }
    get revision() { return this.revisionValue; }
    get state() { return this.stateValue; }
    get lines() { return this.linesValue; }
    get score() { return this.scoreValue; }
    get elapsedSeconds() { return this.elapsedValue; }
    get level() { return this.levelValue; }
    get mode() { return this.modeValue; }
    get variant() { return this.variantValue; }
    get visualFamily() { return VARIANT_CONFIG[this.variantValue].visualFamily; }
    get targetLines() { return this.variantValue === "tetris" ? GAME_MODES[this.modeValue].targetLines : null; }
    get outcome() { return this.outcomeValue; }
    get verifiedRows() { return this.verifiedRowsValue; }
    get recentlyVerifiedRows() { return this.recentlyVerifiedRowsValue; }
    get verificationRevision() { return this.verificationRevisionValue; }
    get holeCount() { return this.holeCountValue; }
    get filledCells() { return this.filledCellsValue; }
    get verifiedRowCount() { return this.verifiedRowsValue.size; }
    get autoplayAssist() { return this.autoplayAssistValue; }
    get structuralIntegrity() {
        if (this.holeCountValue >= 5)
            return "critical";
        if (this.holeCountValue >= 3)
            return "warning";
        return "stable";
    }
    consumePresentationEvents() {
        if (this.presentationEventsValue.length === 0)
            return [];
        const events = this.presentationEventsValue;
        this.presentationEventsValue = [];
        return events;
    }
    isCellVerified(row, column) {
        var _a;
        return Boolean(((_a = this.boardData[row]) === null || _a === void 0 ? void 0 : _a[column]) && this.verifiedRowsValue.has(row));
    }
    start() {
        this.reset(false);
        this.stateValue = "playing";
        this.spawnNext();
        this.markDirty();
    }
    reset(resetSelections = false) {
        this.boardData = this.createEmptyBoard();
        this.queue = [];
        this.bag = [];
        this.activeData = null;
        this.heldData = null;
        this.canHold = true;
        this.gravityElapsed = 0;
        this.lockElapsed = 0;
        this.lockResetCount = 0;
        this.linesValue = 0;
        this.scoreValue = 0;
        this.elapsedValue = 0;
        this.levelValue = 1;
        this.stateValue = "idle";
        this.outcomeValue = "none";
        this.verifiedRowsValue.clear();
        this.recentlyVerifiedRowsValue = [];
        this.verificationRevisionValue += 1;
        this.holeCountValue = 0;
        this.filledCellsValue = 0;
        this.presentationEventsValue = [];
        if (resetSelections) {
            this.autoplayAssistValue = false;
            this.modeValue = DEFAULT_GAME_MODE;
            this.variantValue = DEFAULT_GAMEPLAY_VARIANT;
        }
        this.ensureQueue();
        this.markDirty();
    }
    setAutoplayAssist(enabled) {
        if (enabled === this.autoplayAssistValue)
            return;
        this.autoplayAssistValue = enabled;
        if (this.stateValue === "idle") {
            this.queue = [];
            this.bag = [];
            this.ensureQueue();
            this.markDirty();
        }
    }
    setMode(mode) {
        if (mode === this.modeValue || this.variantValue !== "tetris")
            return false;
        this.modeValue = mode;
        this.autoplayAssistValue = false;
        this.reset(false);
        return true;
    }
    setVariant(variant) {
        if (variant === this.variantValue)
            return false;
        this.variantValue = variant;
        this.autoplayAssistValue = false;
        if (variant === "tetris")
            this.modeValue = DEFAULT_GAME_MODE;
        this.reset(false);
        return true;
    }
    pause() {
        if (this.stateValue !== "playing")
            return false;
        this.stateValue = "paused";
        this.markDirty();
        return true;
    }
    resume() {
        if (this.stateValue !== "paused")
            return false;
        this.stateValue = "playing";
        this.gravityElapsed = 0;
        this.markDirty();
        return true;
    }
    togglePause() {
        return this.stateValue === "playing" ? this.pause() : this.resume();
    }
    execute(command) {
        switch (command.type) {
            case "MOVE": return this.moveHorizontal(command.direction);
            case "SOFT_DROP": return this.softDrop();
            case "HARD_DROP":
                this.hardDrop();
                return true;
            case "ROTATE": return this.rotate(command.direction);
            case "HOLD": return this.hold();
            case "PAUSE": return this.togglePause();
        }
    }
    update(deltaSeconds) {
        if (this.stateValue !== "playing" || !this.activeData)
            return;
        const delta = Math.max(0, Math.min(deltaSeconds, 0.1));
        this.elapsedValue += delta;
        this.gravityElapsed += delta;
        const interval = this.gravitySecondsForLevel(this.levelValue);
        while (this.gravityElapsed >= interval) {
            this.gravityElapsed -= interval;
            if (!this.tryMove(0, 1, false))
                break;
        }
        if (this.isGrounded()) {
            this.lockElapsed += delta;
            if (this.lockElapsed >= this.lockDelaySeconds)
                this.lockPiece(false);
        }
        else {
            this.lockElapsed = 0;
        }
    }
    moveHorizontal(direction) { return this.tryMove(direction, 0, true); }
    softDrop() {
        if (!this.tryMove(0, 1, false))
            return false;
        this.scoreValue += 1;
        return true;
    }
    rotate(direction) {
        if (this.stateValue !== "playing" || !this.activeData)
            return false;
        if (this.activeData.type === "O")
            return true;
        const from = this.activeData.rotation;
        const to = ((from + direction + 4) % 4);
        const key = `${from}>${to}`;
        const kicks = this.activeData.type === "I" ? I_KICKS[key] : JLSTZ_KICKS[key];
        for (const kick of kicks !== null && kicks !== void 0 ? kicks : [{ x: 0, y: 0 }]) {
            const candidate = {
                ...this.activeData,
                rotation: to,
                x: this.activeData.x + kick.x,
                y: this.activeData.y + kick.y,
            };
            if (!this.collides(candidate)) {
                this.activeData = candidate;
                this.maybeResetLockDelay();
                this.markDirty();
                return true;
            }
        }
        return false;
    }
    hardDrop() {
        if (this.stateValue !== "playing" || !this.activeData)
            return;
        let distance = 0;
        while (this.tryMove(0, 1, false))
            distance += 1;
        this.scoreValue += distance * 2;
        this.lockPiece(true);
    }
    hold() {
        if (this.stateValue !== "playing" || !this.activeData || !this.canHold)
            return false;
        const outgoing = this.activeData.type;
        const incoming = this.heldData;
        this.heldData = outgoing;
        this.canHold = false;
        this.resetPieceTimers();
        if (incoming) {
            this.activeData = this.createSpawnPiece(incoming);
            if (this.collides(this.activeData))
                this.finishGame(this.variantValue === "xetris" ? "buffer-overflow" : "stack-out");
        }
        else {
            this.spawnNext();
        }
        this.markDirty();
        return true;
    }
    getActiveCells(piece = this.activeData) {
        if (!piece)
            return [];
        return TETROMINO_ROTATION_STATES[piece.type][piece.rotation].map((cell) => ({
            x: piece.x + cell.x,
            y: piece.y + cell.y,
            type: piece.type,
        }));
    }
    getGhostCells() {
        if (!this.activeData || this.stateValue === "game-over" || this.stateValue === "won")
            return [];
        let ghost = { ...this.activeData };
        while (!this.collides({ ...ghost, y: ghost.y + 1 }))
            ghost = { ...ghost, y: ghost.y + 1 };
        return this.getActiveCells(ghost);
    }
    tryMove(dx, dy, resetLock) {
        if (this.stateValue !== "playing" || !this.activeData)
            return false;
        const candidate = { ...this.activeData, x: this.activeData.x + dx, y: this.activeData.y + dy };
        if (this.collides(candidate))
            return false;
        this.activeData = candidate;
        if (resetLock)
            this.maybeResetLockDelay();
        this.markDirty();
        return true;
    }
    maybeResetLockDelay() {
        if (!this.isGrounded()) {
            this.lockElapsed = 0;
            return;
        }
        if (this.lockResetCount < this.maxLockResets) {
            this.lockElapsed = 0;
            this.lockResetCount += 1;
        }
    }
    isGrounded() {
        return Boolean(this.activeData && this.collides({ ...this.activeData, y: this.activeData.y + 1 }));
    }
    collides(piece) {
        var _a;
        for (const cell of this.getActiveCells(piece)) {
            if (cell.x < 0 || cell.x >= this.columns || cell.y >= this.rows)
                return true;
            if (cell.y >= 0 && ((_a = this.boardData[cell.y]) === null || _a === void 0 ? void 0 : _a[cell.x]))
                return true;
        }
        return false;
    }
    lockPiece(hardDropped = false) {
        if (!this.activeData || this.stateValue !== "playing")
            return;
        const lockedPiece = this.activeData;
        const cells = this.getActiveCells(lockedPiece);
        if (cells.some((cell) => cell.y < 0)) {
            this.finishGame(this.variantValue === "xetris" ? "buffer-overflow" : "stack-out");
            return;
        }
        for (const cell of cells) {
            const row = this.boardData[cell.y];
            if (row)
                row[cell.x] = cell.type;
        }
        const eventStart = this.presentationEventsValue.length;
        let clearedRows = [];
        let verifiedRows = [];
        if (this.variantValue === "xetris")
            verifiedRows = this.resolveXetrisLock();
        else
            clearedRows = this.resolveTetrisLock();
        // Outcome events can be produced while resolving the lock. Keep the
        // presentation order deterministic: settle feedback first, then victory or
        // failure. The renderer and future audio director consume this same stream.
        const outcomeEvents = this.presentationEventsValue.splice(eventStart);
        this.presentationEventsValue.push({
            type: "PIECE_LOCKED",
            variant: this.variantValue,
            visualFamily: this.visualFamily,
            pieceType: lockedPiece.type,
            cells: cells.map((cell) => ({ x: cell.x, y: cell.y })),
            hardDropped,
            clearedRows,
            verifiedRows,
        });
        this.presentationEventsValue.push(...outcomeEvents);
        if (this.stateValue !== "playing") {
            this.markDirty();
            return;
        }
        this.canHold = true;
        this.resetPieceTimers();
        this.spawnNext();
        this.markDirty();
    }
    resolveTetrisLock() {
        var _a, _b;
        const clearedRows = this.clearLines();
        const cleared = clearedRows.length;
        if (cleared > 0) {
            this.linesValue += cleared;
            this.levelValue = Math.floor(this.linesValue / 10) + 1;
            const base = (_a = [0, 100, 300, 500, 800][cleared]) !== null && _a !== void 0 ? _a : cleared * 250;
            this.scoreValue += base * this.levelValue;
        }
        if (this.modeValue === "strict" && this.linesValue >= ((_b = GAME_MODES.strict.targetLines) !== null && _b !== void 0 ? _b : 10)) {
            this.stateValue = "won";
            this.outcomeValue = "tetris-complete";
            this.activeData = null;
            this.canHold = false;
            this.resetPieceTimers();
            this.presentationEventsValue.push({ type: "GAME_OUTCOME", variant: this.variantValue, outcome: "tetris-complete" });
        }
        return clearedRows;
    }
    resolveXetrisLock() {
        var _a;
        const newlyVerified = [];
        for (let row = 0; row < this.rows; row += 1) {
            if (((_a = this.boardData[row]) === null || _a === void 0 ? void 0 : _a.every(Boolean)) && !this.verifiedRowsValue.has(row)) {
                this.verifiedRowsValue.add(row);
                newlyVerified.push(row);
            }
        }
        this.recentlyVerifiedRowsValue = newlyVerified;
        if (newlyVerified.length > 0) {
            this.verificationRevisionValue += 1;
            this.linesValue = this.verifiedRowsValue.size;
            this.scoreValue += newlyVerified.length * 1500 + (newlyVerified.length >= 4 ? 4000 : 0);
        }
        this.filledCellsValue = this.countFilledCells();
        this.holeCountValue = XetrisPlanner.countHoles(this.boardData);
        this.levelValue = Math.max(1, Math.floor(this.filledCellsValue / 20) + 1);
        if (this.filledCellsValue === this.columns * this.rows) {
            this.stateValue = "won";
            this.outcomeValue = "xetris-complete";
            this.activeData = null;
            this.canHold = false;
            this.resetPieceTimers();
            this.presentationEventsValue.push({ type: "GAME_OUTCOME", variant: this.variantValue, outcome: "xetris-complete" });
            return newlyVerified;
        }
        if (this.holeCountValue > VARIANT_CONFIG.xetris.maximumHoles) {
            this.finishGame("structural-failure");
        }
        return newlyVerified;
    }
    clearLines() {
        const clearedRows = [];
        for (let rowIndex = this.rows - 1; rowIndex >= 0; rowIndex -= 1) {
            const row = this.boardData[rowIndex];
            if (row === null || row === void 0 ? void 0 : row.every(Boolean)) {
                clearedRows.push(rowIndex);
                this.boardData.splice(rowIndex, 1);
                this.boardData.unshift(Array.from({ length: this.columns }, () => null));
                rowIndex += 1;
            }
        }
        return clearedRows;
    }
    spawnNext() {
        this.ensureQueue();
        const type = this.queue.shift();
        if (!type)
            throw new Error("Piece queue unexpectedly empty");
        this.ensureQueue();
        this.activeData = this.createSpawnPiece(type);
        this.resetPieceTimers();
        if (this.collides(this.activeData))
            this.finishGame(this.variantValue === "xetris" ? "buffer-overflow" : "stack-out");
    }
    createSpawnPiece(type) {
        return { type, rotation: 0, x: Math.floor(this.columns / 2) - 1, y: this.variantValue === "xetris" ? -1 : 1 };
    }
    ensureQueue() {
        if (this.variantValue === "xetris") {
            if (this.autoplayAssistValue) {
                while (this.queue.length < 3)
                    this.queue.push("O");
            }
            else if (this.queue.length < 3) {
                const planned = XetrisPlanner.planQueue(this.boardData, 3 - this.queue.length);
                this.queue.push(...planned);
            }
            return;
        }
        while (this.queue.length < 7) {
            if (this.bag.length === 0)
                this.bag = this.shuffle([...PIECE_TYPES]);
            const piece = this.bag.pop();
            if (piece)
                this.queue.push(piece);
        }
    }
    shuffle(values) {
        for (let index = values.length - 1; index > 0; index -= 1) {
            const randomIndex = Math.floor(this.random() * (index + 1));
            const current = values[index];
            values[index] = values[randomIndex];
            values[randomIndex] = current;
        }
        return values;
    }
    gravitySecondsForLevel(level) {
        return Math.max(0.06, 0.72 * Math.pow(0.86, Math.max(0, level - 1)));
    }
    resetPieceTimers() {
        this.gravityElapsed = 0;
        this.lockElapsed = 0;
        this.lockResetCount = 0;
    }
    createEmptyBoard() {
        return Array.from({ length: this.rows }, () => Array.from({ length: this.columns }, () => null));
    }
    countFilledCells() {
        let filled = 0;
        for (const row of this.boardData)
            for (const cell of row)
                if (cell)
                    filled += 1;
        return filled;
    }
    finishGame(outcome) {
        this.stateValue = "game-over";
        this.outcomeValue = outcome;
        this.activeData = null;
        this.canHold = false;
        this.resetPieceTimers();
        this.presentationEventsValue.push({ type: "GAME_OUTCOME", variant: this.variantValue, outcome });
        this.markDirty();
    }
    markDirty() { this.revisionValue += 1; }
}
