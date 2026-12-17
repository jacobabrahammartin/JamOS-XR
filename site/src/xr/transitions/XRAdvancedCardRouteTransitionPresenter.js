const clamp01 = (value) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
const lerp = (a, b, t) => a + (b - a) * t;
const minimumJerk01 = (value) => {
    const t = clamp01(value);
    return t * t * t * (10 + t * (-15 + 6 * t));
};
const minimumJerkRange = (edge0, edge1, value) => {
    if (edge1 <= edge0)
        return value >= edge1 ? 1 : 0;
    return minimumJerk01((value - edge0) / (edge1 - edge0));
};
const copyPose = (source, target) => {
    target.x = source.x;
    target.y = source.y;
    target.z = source.z;
    target.ry = source.ry;
    target.scale = source.scale;
    target.opacity = source.opacity;
    return target;
};
const clonePose = (source) => ({
    x: source.x,
    y: source.y,
    z: source.z,
    ry: source.ry,
    scale: source.scale,
    opacity: source.opacity,
});
/**
 * Advanced route animation authority.
 *
 * The rail owns card resources and authored steady poses. This presenter owns
 * only the finite stack/hold/unstack transaction and returns direct visible
 * poses plus text presentation samples. It is fully dormant while settled.
 */
export class XRAdvancedCardRouteTransitionPresenter {
    phase = null;
    revision = 0;
    destinationDeckScale = 1;
    anchor = { x: 0, y: 0, z: 0, ry: 0, scale: 1, opacity: 1 };
    sourcePoses = [];
    targetPoses = [];
    cells = [];
    sourceCardCount = 0;
    destinationCardCount = 0;
    maxDistance = 1;
    snapshot = {
        mode: 'advanced',
        kind: 'idle',
        progress: 1,
        token: 0,
        layout: 'rail',
        fromSection: '',
        toSection: '',
        anchorIndex: 0,
        sourceCardCount: 0,
        destinationCardCount: 0,
        destinationDeckScale: 1,
    };
    beginStacking(request) {
        const count = request.sourcePoses.length;
        const anchorIndex = Math.max(0, Math.min(Math.max(0, count - 1), Math.trunc(request.sourceIndex)));
        this.sourcePoses = request.sourcePoses.map(clonePose);
        this.targetPoses = [];
        this.cells = (request.gridCells ?? []).map((cell) => ({ row: cell.row, column: cell.column }));
        this.sourceCardCount = count;
        this.destinationCardCount = 0;
        this.destinationDeckScale = Math.max(0.001, Number.isFinite(request.destinationDeckScale) ? request.destinationDeckScale : 1);
        const sourceAnchor = this.sourcePoses[anchorIndex] ?? this.anchor;
        copyPose(sourceAnchor, this.anchor);
        this.anchor.ry = 0;
        this.anchor.opacity = 1;
        this.maxDistance = this.computeMaxDistance(count, anchorIndex, request.layout);
        this.phase = {
            kind: 'stacking-out',
            token: request.token,
            layout: request.layout,
            fromSection: request.fromSection,
            toSection: request.toSection,
            anchorIndex,
            elapsed: 0,
            duration: this.resolveStackDuration(request.fromSection, request.layout),
        };
        this.revision++;
    }
    beginUnstacking(request) {
        const previous = this.phase;
        const count = request.targetPoses.length;
        const anchorIndex = Math.max(0, Math.min(Math.max(0, count - 1), Math.trunc(request.destinationIndex)));
        this.targetPoses = request.targetPoses.map(clonePose);
        this.cells = (request.gridCells ?? []).map((cell) => ({ row: cell.row, column: cell.column }));
        this.destinationCardCount = count;
        this.maxDistance = this.computeMaxDistance(count, anchorIndex, request.layout);
        if (!previous) {
            const fallback = this.targetPoses[anchorIndex];
            if (fallback) {
                copyPose(fallback, this.anchor);
                this.anchor.ry = 0;
            }
        }
        this.phase = {
            kind: 'unstacking-in',
            token: request.token,
            layout: request.layout,
            fromSection: request.fromSection,
            toSection: request.toSection,
            anchorIndex,
            elapsed: 0,
            duration: this.resolveUnstackDuration(request.toSection, request.layout),
        };
        this.revision++;
    }
    cancel() {
        this.phase = null;
        this.sourcePoses = [];
        this.targetPoses = [];
        this.cells = [];
        this.sourceCardCount = 0;
        this.destinationCardCount = 0;
        this.revision++;
    }
    update(dt) {
        const phase = this.phase;
        if (!phase)
            return false;
        if (phase.kind === 'holding-stack')
            return true;
        phase.elapsed = Math.min(phase.duration, phase.elapsed + Math.max(0, Number.isFinite(dt) ? dt : 0));
        if (phase.elapsed < phase.duration)
            return true;
        if (phase.kind === 'stacking-out') {
            phase.kind = 'holding-stack';
            phase.elapsed = phase.duration;
            this.revision++;
            return true;
        }
        this.cancel();
        return false;
    }
    hasActiveTransaction() {
        return this.phase !== null;
    }
    canCommit(token) {
        return !!this.phase && this.phase.kind === 'holding-stack' && this.phase.token === token;
    }
    ownsDirectCardPose() {
        return this.phase !== null;
    }
    getSnapshot() {
        const phase = this.phase;
        const snapshot = this.snapshot;
        snapshot.sourceCardCount = this.sourceCardCount;
        snapshot.destinationCardCount = this.destinationCardCount;
        snapshot.destinationDeckScale = this.destinationDeckScale;
        if (!phase) {
            snapshot.kind = 'idle';
            snapshot.progress = 1;
            snapshot.token = 0;
            snapshot.layout = 'rail';
            snapshot.fromSection = '';
            snapshot.toSection = '';
            snapshot.anchorIndex = 0;
            return snapshot;
        }
        snapshot.kind = phase.kind;
        snapshot.progress = phase.kind === 'holding-stack' ? 1 : clamp01(phase.elapsed / Math.max(0.0001, phase.duration));
        snapshot.token = phase.token;
        snapshot.layout = phase.layout;
        snapshot.fromSection = phase.fromSection;
        snapshot.toSection = phase.toSection;
        snapshot.anchorIndex = phase.anchorIndex;
        return snapshot;
    }
    resolvePresentedPose(index, steady, out) {
        const phase = this.phase;
        if (!phase)
            return false;
        const raw = phase.kind === 'holding-stack' ? 1 : clamp01(phase.elapsed / Math.max(0.0001, phase.duration));
        const distance = this.cardDistance(index, phase.anchorIndex, phase.layout);
        const normalizedDistance = clamp01(distance / Math.max(1, this.maxDistance));
        const aboutVariant = phase.fromSection === 'about' || phase.toSection === 'about';
        const stackPose = this.resolveStackPose(index, phase.anchorIndex, phase.layout, aboutVariant, out);
        if (phase.kind === 'holding-stack')
            return true;
        const delay = phase.kind === 'stacking-out'
            ? (1 - normalizedDistance) * (aboutVariant ? 0.20 : 0.16)
            : normalizedDistance * (aboutVariant ? 0.22 : 0.18);
        const local = minimumJerkRange(delay, 1, raw);
        const from = phase.kind === 'stacking-out'
            ? (this.sourcePoses[index] ?? steady)
            : stackPose;
        const to = phase.kind === 'stacking-out'
            ? stackPose
            : (this.targetPoses[index] ?? steady);
        out.x = lerp(from.x, to.x, local);
        out.y = lerp(from.y, to.y, local);
        out.z = lerp(from.z, to.z, local);
        out.ry = lerp(from.ry, to.ry, local);
        out.scale = lerp(from.scale, to.scale, local);
        out.opacity = lerp(from.opacity, to.opacity, local);
        if (aboutVariant) {
            const ribbon = Math.sin(Math.PI * local);
            const weight = 0.38 + normalizedDistance * 0.62;
            out.y += ribbon * (phase.layout === 'grid' ? 0.028 : 0.044) * weight;
            out.z += ribbon * (phase.layout === 'grid' ? 0.018 : 0.028) * weight;
            out.ry += Math.sign(index - phase.anchorIndex) * ribbon * 0.018 * weight;
        }
        return true;
    }
    resolveTextSample(index, out) {
        const phase = this.phase;
        if (!phase)
            return false;
        const raw = phase.kind === 'holding-stack' ? 1 : clamp01(phase.elapsed / Math.max(0.0001, phase.duration));
        const distance = this.cardDistance(index, phase.anchorIndex, phase.layout);
        const normalizedDistance = clamp01(distance / Math.max(1, this.maxDistance));
        const aboutVariant = phase.fromSection === 'about' || phase.toSection === 'about';
        const delay = phase.kind === 'unstacking-in'
            ? normalizedDistance * (aboutVariant ? 0.20 : 0.16)
            : (1 - normalizedDistance) * (aboutVariant ? 0.16 : 0.12);
        const local = minimumJerkRange(delay, 1, raw);
        const dissolving = phase.kind !== 'unstacking-in';
        const sharpness = dissolving
            ? 1 - minimumJerkRange(0.08, index === phase.anchorIndex ? 0.90 : 0.72, local)
            : minimumJerkRange(index === phase.anchorIndex ? 0.18 : 0.30, aboutVariant ? 0.94 : 0.88, local);
        const visibleAmount = dissolving
            ? 1 - minimumJerkRange(index === phase.anchorIndex ? 0.46 : 0.32, 0.96, local)
            : minimumJerkRange(0.04, 0.70, local);
        const bloom = minimumJerkRange(0.02, 0.30, local) * (1 - minimumJerkRange(0.68, 1, local));
        out.sharpness = clamp01(sharpness);
        out.visibleAmount = clamp01(visibleAmount);
        out.bloom = clamp01(bloom);
        out.blurScale = lerp(1.105, 1.01, out.sharpness);
        return true;
    }
    resolveStackPose(index, anchorIndex, layout, aboutVariant, out) {
        const distance = this.cardDistance(index, anchorIndex, layout);
        const side = Math.sign(index - anchorIndex);
        if (layout === 'grid') {
            const anchorCell = this.cells[anchorIndex];
            const cell = this.cells[index];
            const dx = (cell?.column ?? index) - (anchorCell?.column ?? anchorIndex);
            const dy = (cell?.row ?? 0) - (anchorCell?.row ?? 0);
            out.x = this.anchor.x + dx * 0.0015;
            out.y = this.anchor.y - dy * 0.0010;
        }
        else {
            out.x = this.anchor.x + side * distance * 0.0015;
            out.y = this.anchor.y - distance * 0.0010;
        }
        out.z = this.anchor.z - distance * (aboutVariant ? 0.0042 : 0.0035);
        out.ry = 0;
        out.scale = this.destinationDeckScale * (1 - Math.min(distance, 6) * (aboutVariant ? 0.010 : 0.008));
        out.opacity = index === anchorIndex ? 1 : Math.max(0.56, 0.82 - distance * 0.035);
        return out;
    }
    cardDistance(index, anchorIndex, layout) {
        if (layout === 'rail')
            return Math.abs(index - anchorIndex);
        const anchor = this.cells[anchorIndex];
        const cell = this.cells[index];
        if (!anchor || !cell)
            return Math.abs(index - anchorIndex);
        return Math.abs(anchor.row - cell.row) + Math.abs(anchor.column - cell.column);
    }
    computeMaxDistance(count, anchorIndex, layout) {
        let max = 1;
        for (let index = 0; index < count; index++)
            max = Math.max(max, this.cardDistance(index, anchorIndex, layout));
        return max;
    }
    resolveStackDuration(fromSection, layout) {
        if (fromSection === 'about')
            return layout === 'grid' ? 0.48 : 0.44;
        return layout === 'grid' ? 0.41 : 0.36;
    }
    resolveUnstackDuration(toSection, layout) {
        if (toSection === 'about')
            return layout === 'grid' ? 0.74 : 0.68;
        return layout === 'grid' ? 0.61 : 0.54;
    }
}
export default XRAdvancedCardRouteTransitionPresenter;
