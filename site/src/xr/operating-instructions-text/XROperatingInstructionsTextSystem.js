import { XROperatingInstructionsRowConveyor } from './XROperatingInstructionsRowConveyor.js';
import { XROperatingInstructionsTextRenderer } from './XROperatingInstructionsTextRenderer.js';
import { XROperatingInstructionsTypingStateMachine } from './XROperatingInstructionsTypingStateMachine.js';
function runtimeNow() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
/**
 * Integration-facing manual-default operating-instructions system.
 *
 * The authored text_panel and exact-aspect carrier remain stationary. Only the
 * conveyor content root moves. Typing can advance into a row only while that
 * row is physically on the invisible carrier panel.
 */
export class XROperatingInstructionsTextSystem {
    options;
    renderer;
    conveyor;
    typing;
    binding = null;
    prepared = null;
    state = 'dormant';
    openActive = false;
    dismissalActive = false;
    sessionRevision = 0;
    prepareRevision = 0;
    rowHoldUntilMs = 0;
    pendingNextRowIndex = null;
    waitingForManualScroll = false;
    manualScrollWasActive = false;
    dismissalPromise = null;
    dismissalResolve = null;
    lastReason = 'constructed-dormant';
    failureMessage = null;
    disposed = false;
    constructor(options = {}) {
        const visibleRowCount = Math.max(2, Math.floor(options.renderer?.visibleRowCount ?? options.conveyor?.visibleRowCount ?? 8));
        this.options = {
            ...options,
            rowCompletePauseMs: Math.max(0, options.rowCompletePauseMs ?? 260),
        };
        this.renderer = new XROperatingInstructionsTextRenderer({
            ...options.renderer,
            visibleRowCount,
        });
        this.typing = new XROperatingInstructionsTypingStateMachine(options.typing);
        this.conveyor = new XROperatingInstructionsRowConveyor({
            ...options.conveyor,
            visibleRowCount,
            requestFrame: (reason) => this.requestFrame(reason),
            onRowMaterialized: (rowIndex, unit) => this.renderer.mountRow(rowIndex, unit),
        });
        this.bindTypingObserver();
    }
    bind(binding) {
        this.assertActive('bind');
        this.unbind('rebind');
        this.binding = binding;
        this.state = 'bound';
        this.failureMessage = null;
        this.lastReason = 'authored-panel-bound';
    }
    async prepare(document) {
        this.assertActive('prepare');
        const binding = this.binding;
        if (!binding)
            throw new Error('[XROperatingInstructionsTextSystem] bind() must complete before prepare()');
        this.close('prepare-replacement');
        this.conveyor.unbind('prepare-replacement');
        this.renderer.clearMountedRows();
        this.prepared = null;
        this.state = 'preparing';
        this.failureMessage = null;
        const revision = ++this.prepareRevision;
        try {
            const prepared = await this.renderer.prepare(document, binding);
            if (this.disposed || revision !== this.prepareRevision || binding !== this.binding)
                return false;
            this.prepared = prepared;
            this.conveyor.bind(binding, prepared);
            this.state = 'ready';
            this.lastReason = `prepared:${prepared.documentId}:manual-default`;
            this.requestFrame('operating-instructions-conveyor-prepared');
            return true;
        }
        catch (error) {
            if (revision === this.prepareRevision) {
                this.state = 'failed';
                this.failureMessage = error instanceof Error ? error.message : String(error);
                this.lastReason = `prepare-failed:${this.failureMessage}`;
            }
            return false;
        }
    }
    open(options = {}) {
        this.assertActive('open');
        const prepared = this.prepared;
        if (!prepared || this.state === 'failed')
            return false;
        this.close('open-reset');
        this.openActive = true;
        this.dismissalActive = false;
        this.sessionRevision += 1;
        this.rowHoldUntilMs = 0;
        this.pendingNextRowIndex = null;
        this.waitingForManualScroll = false;
        this.manualScrollWasActive = false;
        this.renderer.hideAllCharacters();
        this.conveyor.resetImmediate(0, 'panel-open-top');
        this.conveyor.setInteractionActive(true, 'panel-open');
        this.typing.begin(prepared, this.sessionRevision);
        this.state = 'typing';
        this.typing.startTyping(0);
        this.lastReason = options.reason ?? 'panel-open-manual-default';
        this.requestFrame('operating-instructions-typing-start');
        return true;
    }
    requestUntypeForClose(reason = 'panel-close-untyping') {
        this.assertActive('requestUntypeForClose');
        if (this.dismissalPromise)
            return this.dismissalPromise;
        const visible = this.renderer.getCarrierVisibleTypedCharacterIndexes();
        if (!this.openActive || visible.length === 0) {
            this.close(reason);
            return Promise.resolve();
        }
        this.dismissalActive = true;
        this.waitingForManualScroll = false;
        this.rowHoldUntilMs = 0;
        this.pendingNextRowIndex = null;
        this.conveyor.setInteractionActive(false, reason);
        this.typing.cancel(`${reason}:replace-typing`);
        this.dismissalPromise = new Promise((resolve) => {
            this.dismissalResolve = resolve;
        });
        this.state = 'untyping';
        this.typing.startUntyping(visible);
        this.lastReason = `${reason}:reverse-visible-character-order`;
        this.requestFrame('operating-instructions-untyping-start');
        return this.dismissalPromise;
    }
    close(reason = 'panel-close') {
        if (this.disposed)
            return;
        this.prepareRevision += 1;
        this.openActive = false;
        this.dismissalActive = false;
        this.rowHoldUntilMs = 0;
        this.pendingNextRowIndex = null;
        this.waitingForManualScroll = false;
        this.manualScrollWasActive = false;
        this.conveyor.setInteractionActive(false, reason);
        this.typing.cancel(reason);
        this.renderer.hideAllCharacters();
        if (this.prepared)
            this.conveyor.resetImmediate(0, reason);
        if (this.state !== 'failed')
            this.state = this.prepared ? 'ready' : 'dormant';
        const resolve = this.dismissalResolve;
        this.dismissalResolve = null;
        this.dismissalPromise = null;
        resolve?.();
        this.lastReason = reason;
    }
    update(nowMs = runtimeNow()) {
        if (this.disposed)
            return false;
        const conveyorChanged = this.conveyor.update(nowMs);
        const conveyorActive = this.conveyor.hasActiveFrameWork();
        if (conveyorActive) {
            this.manualScrollWasActive = true;
            this.state = 'manual-scrolling';
            this.typing.pause('manual-scroll');
        }
        else if (this.manualScrollWasActive) {
            this.manualScrollWasActive = false;
            this.handleScrollSettled();
        }
        if (this.state === 'row-hold' && nowMs >= this.rowHoldUntilMs) {
            this.commitPendingRowAdvance();
        }
        this.syncTypingToCarrierVisibility();
        const active = this.hasActiveFrameWork();
        if (active)
            this.requestFrame('operating-instructions-conveyor-active-work');
        return conveyorChanged || active;
    }
    applyManualAxis(sourceId, axisY, nowMs = runtimeNow(), currentTargetId) {
        if (!this.openActive || this.dismissalActive) {
            return {
                kind: 'passed',
                reason: this.dismissalActive ? 'panel-dismissing' : 'panel-not-open',
                sourceId: String(sourceId || 'unknown-source'),
            };
        }
        const normalizedSourceId = String(sourceId || 'unknown-source');
        const normalizedAxisY = Number.isFinite(axisY) ? axisY : 0;
        if (!currentTargetId || !this.conveyor.ownsTargetId(currentTargetId)) {
            // Clear held-axis state whenever the ray leaves the exact carrier/proxy map.
            this.conveyor.applyAxis(normalizedSourceId, 0, nowMs);
            return { kind: 'passed', reason: 'carrier-target-not-owned', sourceId: normalizedSourceId };
        }
        const result = this.conveyor.applyAxis(normalizedSourceId, normalizedAxisY, nowMs);
        if (result.kind === 'scroll-requested' || result.kind === 'scroll-queued') {
            this.typing.pause('manual-scroll');
            this.manualScrollWasActive = true;
            this.state = 'manual-scrolling';
            this.lastReason = `manual-${result.reason}`;
            this.requestFrame('operating-instructions-manual-scroll');
        }
        return result;
    }
    hasActiveFrameWork() {
        return this.conveyor.hasActiveFrameWork() || this.state === 'row-hold';
    }
    getReport() {
        const conveyorReport = this.conveyor.getReport();
        const visibleRange = this.conveyor.getVisibleRange();
        const typingReport = this.typing.getReport();
        return {
            state: this.state,
            bound: !!this.binding,
            prepared: !!this.prepared,
            open: this.openActive,
            documentId: this.prepared?.documentId ?? null,
            rowCount: this.prepared?.rows.length ?? 0,
            materializedRowCount: Number(conveyorReport.materializedRowCount ?? 0),
            visibleCharacterCount: this.renderer.getTypedCharacterIndexes().length,
            activeRowIndex: this.typing.getActiveRowIndex(),
            waitingForManualScroll: this.waitingForManualScroll,
            scrolling: {
                isAnimating: this.conveyor.hasActiveFrameWork(),
                topRowIndex: this.conveyor.getTopRowIndex(),
                firstVisibleRowIndex: visibleRange.first,
                lastVisibleRowIndex: visibleRange.last,
            },
            typing: typingReport,
            renderer: this.renderer.getReport(),
            conveyor: conveyorReport,
            lastReason: this.lastReason,
            failureMessage: this.failureMessage,
            hasActiveFrameWork: this.hasActiveFrameWork(),
        };
    }
    unbind(reason = 'unbind') {
        if (this.disposed)
            return;
        this.close(reason);
        this.conveyor.unbind(reason);
        this.renderer.clearMountedRows();
        this.binding = null;
        this.prepared = null;
        if (this.state !== 'failed')
            this.state = 'dormant';
        this.lastReason = reason;
    }
    dispose() {
        if (this.disposed)
            return;
        this.unbind('dispose');
        this.typing.dispose();
        this.conveyor.dispose();
        this.renderer.dispose();
        this.state = 'disposed';
        this.disposed = true;
    }
    bindTypingObserver() {
        this.typing.setObserver({
            onCharacterVisibility: (characterIndex, visible) => {
                this.renderer.setCharacterVisible(characterIndex, visible);
                this.requestFrame(visible ? 'operating-instructions-character-typed' : 'operating-instructions-character-untyped');
            },
            onRowStarted: (rowIndex, operation) => {
                this.conveyor.ensureAhead(rowIndex);
                this.state = operation === 'typing' ? 'typing' : 'untyping';
                this.lastReason = `${operation}-row-${rowIndex}-started`;
            },
            onRowCompleted: (rowIndex, nextRowIndex, operation) => {
                if (operation === 'untyping') {
                    this.lastReason = `untyping-row-${rowIndex}-completed`;
                    return;
                }
                this.pendingNextRowIndex = nextRowIndex;
                if (nextRowIndex == null) {
                    this.state = 'ready';
                    this.waitingForManualScroll = false;
                    this.lastReason = `typing-row-${rowIndex}-document-complete`;
                    return;
                }
                this.conveyor.ensureAhead(nextRowIndex);
                const rowPause = this.prepared?.rows[rowIndex]?.pauseAfterMs ?? 0;
                this.rowHoldUntilMs = runtimeNow() + Math.max(this.options.rowCompletePauseMs, rowPause);
                this.state = 'row-hold';
                this.lastReason = `typing-row-${rowIndex}-completed-awaiting-next-visible-row`;
                this.requestFrame('operating-instructions-row-hold');
            },
            onSettled: (operation) => {
                if (operation === 'untyping' && this.dismissalActive) {
                    this.openActive = false;
                    this.dismissalActive = false;
                    this.state = 'ready';
                    this.renderer.hideAllCharacters();
                    const resolve = this.dismissalResolve;
                    this.dismissalResolve = null;
                    this.dismissalPromise = null;
                    resolve?.();
                    this.lastReason = 'close-untyping-complete';
                    this.requestFrame('operating-instructions-untyping-complete');
                    return;
                }
                if (operation === 'typing') {
                    this.state = 'ready';
                    this.waitingForManualScroll = false;
                    this.lastReason = 'typing-settled';
                }
            },
            onTimerStateChanged: () => this.requestFrame('operating-instructions-typing-timer-state'),
        });
    }
    commitPendingRowAdvance() {
        this.rowHoldUntilMs = 0;
        const nextRowIndex = this.pendingNextRowIndex;
        if (nextRowIndex == null) {
            this.state = 'ready';
            return;
        }
        if (!this.conveyor.isRowVisible(nextRowIndex)) {
            this.waitingForManualScroll = true;
            this.state = 'waiting-manual-scroll';
            this.typing.pause('row-not-on-carrier');
            this.lastReason = `waiting-for-manual-scroll-to-row-${nextRowIndex}`;
            return;
        }
        this.waitingForManualScroll = false;
        this.pendingNextRowIndex = null;
        this.typing.resume('row-not-on-carrier');
        if (this.typing.continueAfterRow()) {
            this.state = 'typing';
            this.lastReason = `manual-carrier-row-${nextRowIndex}-typing-continued`;
        }
    }
    handleScrollSettled() {
        this.typing.resume('manual-scroll');
        this.syncTypingToCarrierVisibility();
        if (this.pendingNextRowIndex != null && this.conveyor.isRowVisible(this.pendingNextRowIndex)) {
            this.waitingForManualScroll = false;
            this.typing.resume('row-not-on-carrier');
            this.rowHoldUntilMs = runtimeNow() + Math.min(120, this.options.rowCompletePauseMs);
            this.state = 'row-hold';
            this.requestFrame('operating-instructions-next-row-now-on-carrier');
        }
        else if (this.waitingForManualScroll) {
            this.state = 'waiting-manual-scroll';
        }
        else if (this.typing.getOperation() === 'typing') {
            this.state = 'typing';
        }
    }
    syncTypingToCarrierVisibility() {
        if (!this.openActive || this.dismissalActive || this.conveyor.hasActiveFrameWork())
            return;
        const activeRowIndex = this.typing.getActiveRowIndex();
        if (activeRowIndex == null)
            return;
        if (this.conveyor.isRowVisible(activeRowIndex)) {
            this.typing.resume('row-not-on-carrier');
        }
        else {
            this.typing.pause('row-not-on-carrier');
            this.waitingForManualScroll = true;
            this.state = 'waiting-manual-scroll';
        }
    }
    requestFrame(reason) {
        this.options.requestFrame?.(reason);
    }
    assertActive(operation) {
        if (this.disposed)
            throw new Error(`[XROperatingInstructionsTextSystem] ${operation} called after dispose`);
    }
}
