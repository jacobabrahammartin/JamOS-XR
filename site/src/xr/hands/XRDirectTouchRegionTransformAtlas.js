const MIN_SCALE = 1e-5;
const LOCAL_SIGNATURE_STRIDE = 26;

function finiteFrameId(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : -1;
}

function sameNumber(a, b) {
    return Object.is(a, b) || a === b;
}

function writeLocalSignature(node, signature, offset) {
    const position = node.position;
    const quaternion = node.quaternion;
    const scale = node.scale;
    const matrix = node.matrix?.elements;
    signature[offset] = position?.x ?? 0;
    signature[offset + 1] = position?.y ?? 0;
    signature[offset + 2] = position?.z ?? 0;
    signature[offset + 3] = quaternion?.x ?? 0;
    signature[offset + 4] = quaternion?.y ?? 0;
    signature[offset + 5] = quaternion?.z ?? 0;
    signature[offset + 6] = quaternion?.w ?? 1;
    signature[offset + 7] = scale?.x ?? 1;
    signature[offset + 8] = scale?.y ?? 1;
    signature[offset + 9] = scale?.z ?? 1;
    for (let i = 0; i < 16; i++)
        signature[offset + 10 + i] = matrix?.[i] ?? (i % 5 === 0 ? 1 : 0);
}

function localSignatureMatches(node, signature, offset) {
    const position = node.position;
    const quaternion = node.quaternion;
    const scale = node.scale;
    const matrix = node.matrix?.elements;
    if (!sameNumber(signature[offset], position?.x ?? 0)
        || !sameNumber(signature[offset + 1], position?.y ?? 0)
        || !sameNumber(signature[offset + 2], position?.z ?? 0)
        || !sameNumber(signature[offset + 3], quaternion?.x ?? 0)
        || !sameNumber(signature[offset + 4], quaternion?.y ?? 0)
        || !sameNumber(signature[offset + 5], quaternion?.z ?? 0)
        || !sameNumber(signature[offset + 6], quaternion?.w ?? 1)
        || !sameNumber(signature[offset + 7], scale?.x ?? 1)
        || !sameNumber(signature[offset + 8], scale?.y ?? 1)
        || !sameNumber(signature[offset + 9], scale?.z ?? 1))
        return false;
    for (let i = 0; i < 16; i++) {
        if (!sameNumber(signature[offset + 10 + i], matrix?.[i] ?? (i % 5 === 0 ? 1 : 0)))
            return false;
    }
    return true;
}

function createRecord(root) {
    return {
        root,
        frameId: -1,
        lineage: [],
        localSignature: new Float64Array(0),
        worldX: 0,
        worldY: 0,
        worldZ: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
        maxScale: 1,
        worldSignature: new Float64Array(16),
        valid: false,
    };
}

/**
 * PASS69.509 — shared direct-touch region transform atlas.
 *
 * This class owns no interaction truth. It only memoizes region-root spatial
 * data already produced by Object3D.updateWorldMatrix() so the two independent
 * hand lanes do not recompute identical region transforms in the same XR frame.
 *
 * Reuse is fail-conservative. A cached sample is rejected when the root's
 * parent chain changes or when any node in that chain changes local transform
 * state. Exact per-hand contact evaluation remains outside this atlas.
 */
export class XRDirectTouchRegionTransformAtlas {
    records = new WeakMap();
    frameId = -1;
    frameSamples = 0;
    frameReuseHits = 0;
    frameRefreshes = 0;
    totalSamples = 0;
    totalReuseHits = 0;
    totalRefreshes = 0;

    beginFrame(frameId) {
        const nextFrameId = finiteFrameId(frameId);
        if (nextFrameId === this.frameId)
            return;
        this.frameId = nextFrameId;
        this.frameSamples = 0;
        this.frameReuseHits = 0;
        this.frameRefreshes = 0;
    }

    getDiagnostics() {
        return {
            frameId: this.frameId,
            frameSamples: this.frameSamples,
            frameReuseHits: this.frameReuseHits,
            frameRefreshes: this.frameRefreshes,
            totalSamples: this.totalSamples,
            totalReuseHits: this.totalReuseHits,
            totalRefreshes: this.totalRefreshes,
        };
    }

    sample(root, frameId = this.frameId) {
        if (!root?.isObject3D)
            return null;
        this.beginFrame(frameId);
        this.frameSamples += 1;
        this.totalSamples += 1;

        let record = this.records.get(root);
        if (!record) {
            record = createRecord(root);
            this.records.set(root, record);
        }

        if (record.valid && record.frameId === this.frameId && this.isSpatiallyReusable(record)) {
            this.frameReuseHits += 1;
            this.totalReuseHits += 1;
            return record;
        }

        if (!this.refreshRecord(record))
            return null;
        record.frameId = this.frameId;
        record.valid = true;
        this.frameRefreshes += 1;
        this.totalRefreshes += 1;
        return record;
    }

    isRegionNearTip(root, radiusMeters, tip, tipRadius, proximityMeters, frameId = this.frameId) {
        if (!tip?.isVector3 || root?.visible === false)
            return false;
        const sample = this.sample(root, frameId);
        if (!sample)
            return true;
        const radius = Math.max(0, Number(radiusMeters) || 0) * sample.maxScale
            + Math.max(0, Number(tipRadius) || 0)
            + Math.max(0, Number(proximityMeters) || 0);
        const dx = sample.worldX - tip.x;
        const dy = sample.worldY - tip.y;
        const dz = sample.worldZ - tip.z;
        return dx * dx + dy * dy + dz * dz <= radius * radius;
    }

    isSpatiallyReusable(record) {
        const worldElements = record.root.matrixWorld?.elements;
        if (!worldElements)
            return false;
        for (let i = 0; i < 16; i++) {
            if (!sameNumber(record.worldSignature[i], worldElements[i]))
                return false;
        }
        const lineage = record.lineage;
        const signature = record.localSignature;
        let node = record.root;
        let index = 0;
        while (node) {
            if (lineage[index] !== node)
                return false;
            if (!localSignatureMatches(node, signature, index * LOCAL_SIGNATURE_STRIDE))
                return false;
            node = node.parent;
            index += 1;
        }
        return index === lineage.length;
    }

    refreshRecord(record) {
        const root = record.root;
        try {
            root.updateWorldMatrix?.(true, false);
        }
        catch {
            record.valid = false;
            return false;
        }
        const elements = root.matrixWorld?.elements;
        if (!elements)
            return false;
        const sx = Math.hypot(elements[0], elements[1], elements[2]);
        const sy = Math.hypot(elements[4], elements[5], elements[6]);
        const sz = Math.hypot(elements[8], elements[9], elements[10]);
        const worldX = Number(elements[12]);
        const worldY = Number(elements[13]);
        const worldZ = Number(elements[14]);
        if (!Number.isFinite(worldX) || !Number.isFinite(worldY) || !Number.isFinite(worldZ)
            || !Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(sz)) {
            record.valid = false;
            return false;
        }
        record.worldX = worldX;
        record.worldY = worldY;
        record.worldZ = worldZ;
        record.scaleX = sx;
        record.scaleY = sy;
        record.scaleZ = sz;
        record.maxScale = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz), MIN_SCALE);
        for (let i = 0; i < 16; i++)
            record.worldSignature[i] = elements[i];

        let lineageLength = 0;
        for (let node = root; node; node = node.parent)
            lineageLength += 1;
        if (record.lineage.length !== lineageLength) {
            record.lineage = new Array(lineageLength);
            record.localSignature = new Float64Array(lineageLength * LOCAL_SIGNATURE_STRIDE);
        }
        let node = root;
        for (let index = 0; index < lineageLength; index++) {
            record.lineage[index] = node;
            writeLocalSignature(node, record.localSignature, index * LOCAL_SIGNATURE_STRIDE);
            node = node.parent;
        }
        return true;
    }

    invalidate(root = null) {
        if (root?.isObject3D)
            this.records.delete(root);
        else
            this.records = new WeakMap();
    }
}

export default XRDirectTouchRegionTransformAtlas;
