const DEDUPE_WINDOW_MS = 150;
const LOCK_EXPIRY_MS = 4000;
function makeDedupeKey(intent) {
    return `${intent.action}|${intent.targetId ?? ""}|${intent.sourceKind}|${intent.handedness}|${intent.sourceId ?? ""}`;
}
function isSameSource(a, b) {
    if (a.sourceId && b.sourceId)
        return a.sourceId === b.sourceId;
    return a.sourceKind === b.sourceKind && a.handedness === b.handedness;
}
function isCaptureStart(action) {
    return action === "grab-start" || action === "drag-start" || action === "poke-start";
}
function isCaptureMove(action) {
    return action === "grab-move" || action === "drag-move" || action === "poke-move" || action === "hover-move";
}
function isCaptureEnd(action) {
    return action === "grab-end" || action === "drag-end" || action === "poke-end" || action === "press-end" || action === "cancel";
}
function isDedupedAction(action) {
    return action === "activate" || action === "press-start" || action === "press-end" || action === "poke-start" || action === "poke-end" || action === "grab-start" || action === "drag-start";
}
export class XRInputArbiter {
    recentActions = new Map();
    locks = new Map();
    sourceLocks = new Map();
    crossSourceActionMap = new Map();
    diagnostics = {
        lastDecision: "none",
        lastDeniedReason: "",
        preventedDuplicateCount: 0,
        preventedConflictCount: 0,
    };
    submit(intent) {
        this.clearExpiredLocks();
        const now = intent.timestamp;
        const targetId = intent.targetId ?? "";
        const source = { sourceKind: intent.sourceKind, handedness: intent.handedness, sourceId: intent.sourceId };
        if (targetId) {
            const lock = this.locks.get(targetId);
            if (lock && !isSameSource(lock.owner, source)) {
                if (intent.action === "hover" || intent.action === "hover-start" || intent.action === "hover-move") {
                    return this.deny(intent, "hover-locked-target");
                }
                if (intent.action !== "cancel")
                    return this.deny(intent, "target-locked-by-other-source");
            }
        }
        if (isDedupedAction(intent.action) && targetId) {
            const dedupeKey = makeDedupeKey(intent);
            const lastAt = this.recentActions.get(dedupeKey) ?? 0;
            if (now - lastAt < DEDUPE_WINDOW_MS)
                return this.deny(intent, "dedupe-same-source");
            if (this.isAnyRecentActionOnTarget(targetId, intent.action, now))
                return this.deny(intent, "dedupe-cross-source");
            this.recentActions.set(dedupeKey, now);
            this.recordCrossSourceAction(targetId, intent.action, now);
        }
        if (targetId && isCaptureStart(intent.action)) {
            this.locks.set(targetId, { owner: source, targetId, lockedAt: now, lastActivityAt: now, action: intent.action });
            if (source.sourceId)
                this.sourceLocks.set(source.sourceId, targetId);
            return this.allow(intent);
        }
        if (targetId && isCaptureMove(intent.action)) {
            const lock = this.locks.get(targetId);
            if (lock && !isSameSource(lock.owner, source))
                return this.deny(intent, "move-not-lock-owner");
            if (lock)
                lock.lastActivityAt = now;
            return this.allow(intent);
        }
        if (isCaptureEnd(intent.action)) {
            if (targetId) {
                const lock = this.locks.get(targetId);
                if (lock && !isSameSource(lock.owner, source) && intent.action !== "cancel")
                    return this.deny(intent, "end-not-lock-owner");
                this.locks.delete(targetId);
            }
            if (source.sourceId) {
                const lockedTarget = this.sourceLocks.get(source.sourceId);
                if (lockedTarget)
                    this.locks.delete(lockedTarget);
                this.sourceLocks.delete(source.sourceId);
            }
            return this.allow(intent);
        }
        if (intent.action === "activate" && targetId) {
            const lock = this.locks.get(targetId);
            if (lock && !isSameSource(lock.owner, source))
                return this.deny(intent, "activate-locked-target");
        }
        return this.allow(intent);
    }
    claimDeveloperPanel(targetId, owner, action = "grab-start") {
        return this.submit({
            action,
            sourceKind: owner.sourceKind,
            handedness: owner.handedness,
            sourceId: owner.sourceId,
            targetId,
            interactionType: "developer-panel",
            timestamp: performance.now(),
        });
    }
    releaseDeveloperPanel(targetId, owner, action = "grab-end") {
        return this.submit({
            action,
            sourceKind: owner.sourceKind,
            handedness: owner.handedness,
            sourceId: owner.sourceId,
            targetId,
            interactionType: "developer-panel",
            timestamp: performance.now(),
        });
    }
    releaseSource(sourceId, reason = "source-release") {
        if (!sourceId)
            return false;
        let released = false;
        const targetId = this.sourceLocks.get(sourceId);
        if (targetId) {
            const lock = this.locks.get(targetId);
            if (!lock || lock.owner?.sourceId === sourceId) {
                this.locks.delete(targetId);
                released = true;
            }
            this.sourceLocks.delete(sourceId);
        }
        // A source can own at most one capture through sourceLocks, but scrub any
        // stale lock left by an older transaction before this API existed.
        for (const [id, lock] of this.locks) {
            if (lock?.owner?.sourceId !== sourceId)
                continue;
            this.locks.delete(id);
            released = true;
        }
        this.diagnostics.lastDecision = `release-source:${sourceId}:${reason}`;
        this.diagnostics.lastDeniedReason = "";
        return released;
    }

    cancelLocksForTargetPrefix(prefix) {
        for (const targetId of Array.from(this.locks.keys())) {
            if (targetId.startsWith(prefix))
                this.locks.delete(targetId);
        }
        for (const [sourceId, targetId] of Array.from(this.sourceLocks.entries())) {
            if (targetId.startsWith(prefix))
                this.sourceLocks.delete(sourceId);
        }
    }
    isTargetLocked(targetId) {
        return this.locks.has(targetId);
    }
    getLockOwner(targetId) {
        return this.locks.get(targetId)?.owner ?? null;
    }
    clearExpiredLocks() {
        const now = performance.now();
        for (const [id, lock] of this.locks) {
            if (now - lock.lastActivityAt > LOCK_EXPIRY_MS) {
                this.locks.delete(id);
                if (lock.owner.sourceId)
                    this.sourceLocks.delete(lock.owner.sourceId);
            }
        }
        for (const [key, ts] of this.recentActions)
            if (now - ts > DEDUPE_WINDOW_MS * 4)
                this.recentActions.delete(key);
        for (const [key, ts] of this.crossSourceActionMap)
            if (now - ts > DEDUPE_WINDOW_MS * 4)
                this.crossSourceActionMap.delete(key);
    }
    reset() {
        this.recentActions.clear();
        this.locks.clear();
        this.sourceLocks.clear();
        this.crossSourceActionMap.clear();
        this.diagnostics.lastDecision = "reset";
        this.diagnostics.lastDeniedReason = "";
    }
    getDiagnostics() {
        return {
            ...this.diagnostics,
            locks: Array.from(this.locks.values()).map((lock) => ({
                targetId: lock.targetId,
                owner: lock.owner,
                action: lock.action,
                ageMs: performance.now() - lock.lockedAt,
            })),
        };
    }
    crossSourceKey(targetId, action) {
        return `${targetId}|${action}`;
    }
    isAnyRecentActionOnTarget(targetId, action, now) {
        const ts = this.crossSourceActionMap.get(this.crossSourceKey(targetId, action)) ?? 0;
        return now - ts < DEDUPE_WINDOW_MS;
    }
    recordCrossSourceAction(targetId, action, now) {
        this.crossSourceActionMap.set(this.crossSourceKey(targetId, action), now);
    }
    allow(intent) {
        this.diagnostics.lastDecision = `allow:${intent.action}`;
        this.diagnostics.lastDeniedReason = "";
        return { allowed: true, intent };
    }
    deny(intent, reason) {
        this.diagnostics.lastDecision = `deny:${intent.action}`;
        this.diagnostics.lastDeniedReason = reason;
        if (reason.startsWith("dedupe"))
            this.diagnostics.preventedDuplicateCount += 1;
        else
            this.diagnostics.preventedConflictCount += 1;
        return { allowed: false, reason, intent };
    }
}
