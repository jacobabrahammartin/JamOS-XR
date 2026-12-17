import * as THREE from "three";

// PASS69.433 keeps PASS69.432's finite two-leg choreography exactly intact,
// but prepares immutable-by-ownership Vector3/Quaternion transition records once
// at transition start so the XR frame sampler performs no per-card allocation or
// linear search work:
// source layout -> natural odd/even center deck -> destination layout.
// No semantic selection occurs here. The presenter preserves spotlight/focus
// independently and only this resolver owns the visual interpolation.
export const SPATIAL_CARD_LAYOUT_TRANSITION_PROFILE = Object.freeze({
    durationSeconds: 0.72,
    collapseFraction: 0.46,
});

const smoothstep = (t) => {
    const x = THREE.MathUtils.clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
};

function vectorFromLike(value) {
    if (value?.isVector3)
        return value.clone();
    if (Array.isArray(value))
        return new THREE.Vector3().fromArray(value);
    return new THREE.Vector3();
}
function quaternionFromLike(value) {
    if (value?.isQuaternion)
        return value.clone();
    if (Array.isArray(value))
        return new THREE.Quaternion().fromArray(value);
    return new THREE.Quaternion();
}

export function createSpatialCardLayoutTransitionSnapshot({
    fromLayout,
    toLayout,
    sourceCards,
    targetCards,
    stackLayout,
    preservedIndex,
    durationSeconds = SPATIAL_CARD_LAYOUT_TRANSITION_PROFILE.durationSeconds,
} = {}) {
    const sourceByIndex = new Map((sourceCards ?? []).map((entry) => [entry.index, entry]));
    const targetByIndex = new Map((targetCards ?? []).map((entry) => [entry.index, entry]));
    const stackByIndex = new Map((stackLayout?.cells ?? []).map((entry) => [entry.index, entry]));
    const indices = Array.from(new Set([...sourceByIndex.keys(), ...targetByIndex.keys()])).sort((a, b) => a - b);
    const maxIndex = indices.length ? indices[indices.length - 1] : -1;
    const cardsByIndex = new Array(maxIndex + 1).fill(null);
    const cards = indices.map((index) => {
        const source = sourceByIndex.get(index) ?? targetByIndex.get(index);
        const target = targetByIndex.get(index) ?? source;
        const stack = stackByIndex.get(index) ?? { position: [0, 0, 0], quaternion: [0, 0, 0, 1] };
        const record = {
            index,
            sourcePosition: vectorFromLike(source?.position),
            sourceQuaternion: quaternionFromLike(source?.quaternion),
            targetPosition: vectorFromLike(target?.position),
            targetQuaternion: quaternionFromLike(target?.quaternion),
            stackPosition: vectorFromLike(stack.position),
            stackQuaternion: quaternionFromLike(stack.quaternion),
            sourceTrackPosition: Number(source?.trackPosition) || 0,
            targetTrackPosition: Number(target?.trackPosition) || 0,
        };
        cardsByIndex[index] = record;
        return record;
    });
    return {
        fromLayout,
        toLayout,
        elapsed: 0,
        duration: Math.max(0.12, Number(durationSeconds) || SPATIAL_CARD_LAYOUT_TRANSITION_PROFILE.durationSeconds),
        preservedIndex: Number.isInteger(preservedIndex) ? preservedIndex : -1,
        stackKind: stackLayout?.kind ?? 'single-center',
        cards,
        cardsByIndex,
        complete: false,
        hotPathPolicy: 'prepared-indexed-records-zero-per-frame-threejs-allocation-zero-linear-card-find',
    };
}

export function advanceSpatialCardLayoutTransition(visual, dt = 0) {
    if (!visual)
        return 1;
    visual.elapsed = Math.min(visual.duration, visual.elapsed + Math.max(0, Number(dt) || 0));
    if (visual.elapsed >= visual.duration)
        visual.complete = true;
    return getSpatialCardLayoutTransitionProgress(visual);
}

export function sampleSpatialCardLayoutTransitionInto(outPosition, outQuaternion, visual, cardIndex) {
    if (!visual)
        return false;
    const card = visual.cardsByIndex?.[cardIndex] ?? null;
    if (!card)
        return false;
    const raw = visual.duration > 0 ? visual.elapsed / visual.duration : 1;
    const collapseFraction = SPATIAL_CARD_LAYOUT_TRANSITION_PROFILE.collapseFraction;
    if (raw <= collapseFraction) {
        const t = smoothstep(raw / collapseFraction);
        outPosition.copy(card.sourcePosition).lerp(card.stackPosition, t);
        outQuaternion.copy(card.sourceQuaternion).slerp(card.stackQuaternion, t);
    }
    else {
        const t = smoothstep((raw - collapseFraction) / Math.max(0.0001, 1 - collapseFraction));
        outPosition.copy(card.stackPosition).lerp(card.targetPosition, t);
        outQuaternion.copy(card.stackQuaternion).slerp(card.targetQuaternion, t);
    }
    return true;
}

export function getSpatialCardLayoutTransitionProgress(visual) {
    if (!visual)
        return 1;
    return THREE.MathUtils.clamp(visual.duration > 0 ? visual.elapsed / visual.duration : 1, 0, 1);
}


// PASS69.437 surface-conformance track authority during Rail/Grid morphs. The
// finite layout transition still owns XYZ motion; this helper only supplies the
// rail sample parameter used by the mesh surface. Rail -> Grid retains the source
// slot while its curvature relaxes. Grid -> Rail adopts the destination slot as
// curvature grows, so no center-stack inference or per-card bend condition exists.
export function resolveSpatialCardLayoutTransitionSurfaceTrackPosition(visual, cardIndex) {
    if (!visual)
        return 0;
    const card = visual.cardsByIndex?.[cardIndex] ?? null;
    if (!card)
        return 0;
    if (visual.fromLayout === 'rail' && visual.toLayout === 'grid')
        return Number(card.sourceTrackPosition) || 0;
    if (visual.fromLayout === 'grid' && visual.toLayout === 'rail')
        return Number(card.targetTrackPosition) || 0;
    const raw = getSpatialCardLayoutTransitionProgress(visual);
    return THREE.MathUtils.lerp(
        Number(card.sourceTrackPosition) || 0,
        Number(card.targetTrackPosition) || 0,
        raw,
    );
}
