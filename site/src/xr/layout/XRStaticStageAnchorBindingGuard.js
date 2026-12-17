const POSITION_EPSILON = 1e-7;
const QUATERNION_EPSILON = 1e-7;
function componentChanged(a, b, epsilon) {
    if (a.length !== b.length)
        return true;
    for (let i = 0; i < a.length; i += 1) {
        if (Math.abs(Number(a[i]) - Number(b[i])) > epsilon)
            return true;
    }
    return false;
}
function poseChanged(previous, next) {
    if (!previous || !next)
        return previous !== next;
    if (previous.sourceName !== next.sourceName)
        return true;
    if (componentChanged(previous.position, next.position, POSITION_EPSILON))
        return true;
    // q and -q represent the same rotation. Compare both signs so an equivalent
    // quaternion serialization cannot force a placement rebind.
    const direct = componentChanged(previous.quaternion, next.quaternion, QUATERNION_EPSILON);
    const negated = componentChanged(previous.quaternion, next.quaternion.map((value) => -Number(value)), QUATERNION_EPSILON);
    return direct && negated;
}
/**
 * Placement-only authority for the split authored front-stage controls.
 *
 * Layout mode is deliberately absent from the pose signature. Switching
 * rail/grid may change which mode button is visible, but it must never rebind
 * the AudioPlayerAnchor or PlaylistAnchor and therefore must not move Media
 * Chrome or Playlist Body.
 */
export class XRStaticStageAnchorBindingGuard {
    previous = {};
    placementRevisionValue = 0;
    layoutOnlySkipCountValue = 0;
    lastReasonValue = 'never';
    lastChangedSlotsValue = [];
    evaluate(next, reason = 'stage-anchor-sync') {
        const slots = new Set([...Object.keys(this.previous), ...Object.keys(next)]);
        const changedSlots = [...slots].filter((slot) => poseChanged(this.previous[slot], next[slot]));
        const placementChanged = changedSlots.length > 0;
        if (placementChanged)
            this.placementRevisionValue += 1;
        else
            this.layoutOnlySkipCountValue += 1;
        this.previous = Object.fromEntries(Object.entries(next).map(([slot, pose]) => [slot, {
                sourceName: String(pose.sourceName),
                position: [Number(pose.position[0]), Number(pose.position[1]), Number(pose.position[2])],
                quaternion: [
                    Number(pose.quaternion[0]),
                    Number(pose.quaternion[1]),
                    Number(pose.quaternion[2]),
                    Number(pose.quaternion[3]),
                ],
            }]));
        this.lastReasonValue = reason;
        this.lastChangedSlotsValue = changedSlots;
        return {
            placementChanged,
            changedSlots,
            reason,
            placementRevision: this.placementRevisionValue,
            layoutOnlySkipCount: this.layoutOnlySkipCountValue,
        };
    }
    getReport() {
        return {
            authority: 'XRStaticStageAnchorBindingGuard',
            placementRevision: this.placementRevisionValue,
            layoutOnlySkipCount: this.layoutOnlySkipCountValue,
            lastReason: this.lastReasonValue,
            lastChangedSlots: [...this.lastChangedSlotsValue],
            layoutModeIncludedInPlacementSignature: false,
            gridModeCanRebindAudioAnchor: false,
            gridModeCanRebindPlaylistAnchor: false,
            mediaChromeAffectedByGridMode: false,
            playlistBodyAffectedByGridMode: false,
        };
    }
}
