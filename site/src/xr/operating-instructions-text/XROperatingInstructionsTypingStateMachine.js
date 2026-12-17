/**
 * Single-timer, revision-cancelled character visibility state machine.
 * It types one logical row at a time and waits for the coordinator before
 * crossing into a row that is not currently on the carrier panel.
 */
export class XROperatingInstructionsTypingStateMachine {
    typingDelayMs;
    untypingDelayMs;
    document = null;
    observer = null;
    operation = 'idle';
    pausedOperation = null;
    pauseReasons = new Set();
    timer = null;
    sessionRevision = 0;
    operationRevision = 0;
    staleCallbackRejections = 0;
    activeRowIndex = null;
    nextRowIndex = null;
    rowCursor = 0;
    visibleCharacterCount = 0;
    untypeQueue = [];
    untypeCursor = 0;
    untypeActiveRow = null;
    disposed = false;
    constructor(options = {}) {
        this.typingDelayMs = Math.max(8, options.typingDelayMs ?? 38);
        this.untypingDelayMs = Math.max(6, options.untypingDelayMs ?? 14);
    }
    setObserver(observer) {
        this.observer = observer;
    }
    begin(document, sessionRevision) {
        this.assertActive('begin');
        this.cancelTimer();
        this.document = document;
        this.sessionRevision = sessionRevision;
        this.operationRevision += 1;
        this.operation = 'idle';
        this.pausedOperation = null;
        this.pauseReasons.clear();
        this.activeRowIndex = null;
        this.nextRowIndex = null;
        this.rowCursor = 0;
        this.visibleCharacterCount = 0;
        this.untypeQueue = [];
        this.untypeCursor = 0;
        this.untypeActiveRow = null;
    }
    startTyping(startRowIndex = 0) {
        this.assertActive('startTyping');
        const rowIndex = this.findNextRenderableRow(startRowIndex, 1);
        if (rowIndex == null) {
            this.operation = 'idle';
            this.observer?.onSettled?.('typing');
            return false;
        }
        this.operationRevision += 1;
        this.operation = 'typing';
        this.pausedOperation = null;
        this.activeRowIndex = rowIndex;
        this.nextRowIndex = null;
        this.rowCursor = 0;
        this.observer?.onRowStarted?.(rowIndex, 'typing');
        this.scheduleTick();
        return true;
    }
    continueAfterRow() {
        this.assertActive('continueAfterRow');
        if (this.operation !== 'waiting-row' || this.nextRowIndex == null)
            return false;
        const rowIndex = this.nextRowIndex;
        this.operationRevision += 1;
        this.operation = 'typing';
        this.activeRowIndex = rowIndex;
        this.nextRowIndex = null;
        this.rowCursor = 0;
        this.observer?.onRowStarted?.(rowIndex, 'typing');
        this.scheduleTick();
        return true;
    }
    startUntyping(visibleCharacterIndexes) {
        this.assertActive('startUntyping');
        this.cancelTimer();
        this.pauseReasons.clear();
        this.pausedOperation = null;
        this.untypeQueue = [...visibleCharacterIndexes].sort((a, b) => b - a);
        this.untypeCursor = 0;
        this.untypeActiveRow = null;
        this.operationRevision += 1;
        if (this.untypeQueue.length === 0) {
            this.operation = 'idle';
            this.activeRowIndex = null;
            this.nextRowIndex = null;
            this.visibleCharacterCount = 0;
            this.observer?.onSettled?.('untyping');
            return false;
        }
        this.operation = 'untyping';
        this.activeRowIndex = null;
        this.nextRowIndex = null;
        this.scheduleTick();
        return true;
    }
    pause(reason) {
        if (this.disposed)
            return;
        const key = String(reason || 'pause');
        this.pauseReasons.add(key);
        if (this.operation === 'typing' || this.operation === 'untyping') {
            this.pausedOperation = this.operation;
            this.operation = 'paused';
            this.cancelTimer();
        }
    }
    resume(reason) {
        if (this.disposed)
            return;
        this.pauseReasons.delete(String(reason || 'pause'));
        if (this.pauseReasons.size > 0 || this.operation !== 'paused' || !this.pausedOperation)
            return;
        this.operation = this.pausedOperation;
        this.pausedOperation = null;
        this.scheduleTick();
    }
    cancel(reason = 'cancel') {
        void reason;
        if (this.disposed)
            return;
        this.cancelTimer();
        this.operationRevision += 1;
        this.operation = 'idle';
        this.pausedOperation = null;
        this.pauseReasons.clear();
        this.activeRowIndex = null;
        this.nextRowIndex = null;
        this.rowCursor = 0;
        this.untypeQueue = [];
        this.untypeCursor = 0;
        this.untypeActiveRow = null;
    }
    getOperation() {
        return this.operation;
    }
    getActiveRowIndex() {
        return this.activeRowIndex;
    }
    getNextRowIndex() {
        return this.nextRowIndex;
    }
    isWaitingForRow() {
        return this.operation === 'waiting-row';
    }
    getReport() {
        return {
            owner: 'XROperatingInstructionsTypingStateMachine',
            operation: this.operation,
            pausedOperation: this.pausedOperation,
            pauseReasons: [...this.pauseReasons],
            sessionRevision: this.sessionRevision,
            operationRevision: this.operationRevision,
            activeRowIndex: this.activeRowIndex,
            nextRowIndex: this.nextRowIndex,
            visibleCharacterCount: this.visibleCharacterCount,
            totalCharacterCount: this.document?.totalCharacterCount ?? 0,
            activeTimerCount: this.timer ? 1 : 0,
            typingDelayMs: this.typingDelayMs,
            untypingDelayMs: this.untypingDelayMs,
            staleCallbackRejections: this.staleCallbackRejections,
            disposed: this.disposed,
        };
    }
    dispose() {
        if (this.disposed)
            return;
        this.cancel('dispose');
        this.document = null;
        this.observer = null;
        this.operation = 'disposed';
        this.disposed = true;
    }
    scheduleTick() {
        if (this.timer || this.pauseReasons.size > 0)
            return;
        if (this.operation !== 'typing' && this.operation !== 'untyping')
            return;
        const sessionRevision = this.sessionRevision;
        const operationRevision = this.operationRevision;
        const operation = this.operation;
        const delay = operation === 'typing' ? this.typingDelayMs : this.untypingDelayMs;
        this.timer = setTimeout(() => {
            this.timer = null;
            this.observer?.onTimerStateChanged?.();
            if (this.disposed
                || sessionRevision !== this.sessionRevision
                || operationRevision !== this.operationRevision
                || operation !== this.operation) {
                this.staleCallbackRejections += 1;
                return;
            }
            if (operation === 'typing')
                this.tickTyping();
            else
                this.tickUntyping();
        }, delay);
        this.observer?.onTimerStateChanged?.();
    }
    tickTyping() {
        const document = this.document;
        const rowIndex = this.activeRowIndex;
        if (!document || rowIndex == null)
            return;
        const row = document.rows[rowIndex];
        if (!row)
            return;
        const placement = row.glyphPlacements[this.rowCursor];
        if (placement) {
            this.observer?.onCharacterVisibility?.(placement.characterIndex, true, rowIndex);
            this.visibleCharacterCount += 1;
            this.rowCursor += 1;
            this.scheduleTick();
            return;
        }
        const next = this.findNextRenderableRow(rowIndex + 1, 1);
        this.operation = 'waiting-row';
        this.nextRowIndex = next;
        this.observer?.onRowCompleted?.(rowIndex, next, 'typing');
        if (next == null) {
            this.operation = 'idle';
            this.activeRowIndex = null;
            this.observer?.onSettled?.('typing');
        }
    }
    tickUntyping() {
        const document = this.document;
        if (!document)
            return;
        const characterIndex = this.untypeQueue[this.untypeCursor];
        if (characterIndex == null) {
            if (this.untypeActiveRow != null)
                this.observer?.onRowCompleted?.(this.untypeActiveRow, null, 'untyping');
            this.operation = 'idle';
            this.activeRowIndex = null;
            this.untypeActiveRow = null;
            this.visibleCharacterCount = 0;
            this.observer?.onSettled?.('untyping');
            return;
        }
        const rowIndex = this.findRowForCharacter(characterIndex);
        if (rowIndex != null && rowIndex !== this.untypeActiveRow) {
            if (this.untypeActiveRow != null)
                this.observer?.onRowCompleted?.(this.untypeActiveRow, rowIndex, 'untyping');
            this.untypeActiveRow = rowIndex;
            this.activeRowIndex = rowIndex;
            this.observer?.onRowStarted?.(rowIndex, 'untyping');
        }
        this.observer?.onCharacterVisibility?.(characterIndex, false, rowIndex ?? -1);
        this.visibleCharacterCount = Math.max(0, this.visibleCharacterCount - 1);
        this.untypeCursor += 1;
        this.scheduleTick();
    }
    findNextRenderableRow(startRowIndex, direction) {
        const document = this.document;
        if (!document)
            return null;
        let index = Math.floor(startRowIndex);
        if (direction > 0 && index < 0)
            index = 0;
        if (direction < 0 && index >= document.rows.length)
            index = document.rows.length - 1;
        for (; index >= 0 && index < document.rows.length; index += direction) {
            if (document.rows[index]?.glyphPlacements.length)
                return index;
        }
        return null;
    }
    findRowForCharacter(characterIndex) {
        const document = this.document;
        if (!document)
            return null;
        for (const row of document.rows) {
            if (characterIndex >= row.firstCharacterIndex && characterIndex <= row.lastCharacterIndex)
                return row.rowIndex;
        }
        return null;
    }
    cancelTimer() {
        if (!this.timer)
            return;
        clearTimeout(this.timer);
        this.timer = null;
        this.observer?.onTimerStateChanged?.();
    }
    assertActive(operation) {
        if (this.disposed)
            throw new Error(`[XROperatingInstructionsTypingStateMachine] ${operation} called after dispose`);
    }
}
