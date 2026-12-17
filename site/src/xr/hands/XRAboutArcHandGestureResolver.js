const FINGER_CHAINS = Object.freeze([
    Object.freeze(["index-finger-metacarpal", "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip"]),
    Object.freeze(["middle-finger-metacarpal", "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip"]),
    Object.freeze(["ring-finger-metacarpal", "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip"]),
    Object.freeze(["pinky-finger-metacarpal", "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip"]),
]);

const REQUIRED_JOINTS = Object.freeze([
    ...FINGER_CHAINS.flat(),
    "thumb-tip",
]);

export const XR_ABOUT_ARC_HAND_GESTURE_PHASE = Object.freeze({
    DORMANT: "dormant",
    OPEN_PALM: "open-palm",
});

const PROFILE = Object.freeze({
    minMeanExtensionRatio: 0.82,
    minTipSpanPalmWidths: 1.02,
    minThumbGapPalmWidths: 0.24,
});

const clamp01 = (value) => Math.max(0, Math.min(1, Number(value) || 0));
const validJoint = (state, name) => {
    const joint = state?.joints?.get?.(name);
    return joint?.valid === true ? joint : null;
};
const distance = (a, b) => a?.position && b?.position && typeof a.position.distanceTo === "function"
    ? a.position.distanceTo(b.position)
    : Number.POSITIVE_INFINITY;

function chainExtensionRatio(state, chain) {
    const j0 = validJoint(state, chain[0]);
    const j1 = validJoint(state, chain[1]);
    const j2 = validJoint(state, chain[2]);
    const j3 = validJoint(state, chain[3]);
    const j4 = validJoint(state, chain[4]);
    const validCount = Number(j0 !== null) + Number(j1 !== null) + Number(j2 !== null) + Number(j3 !== null) + Number(j4 !== null);
    const pathLength = distance(j0, j1) + distance(j1, j2) + distance(j2, j3) + distance(j3, j4);
    const chord = distance(j0, j4);
    return validCount === 5 && Number.isFinite(chord) && pathLength > 0.001
        ? clamp01(chord / pathLength)
        : 0;
}

/**
 * PASS69.488 — About-only raised/open-palm intent resolver.
 *
 * This resolver consumes the canonical XRHandJointSampler snapshot only. It does
 * not sample XRFrame, raycast, inspect scene objects, own targets, or decide Arc
 * visibility. The About Arc interaction lane is allowed to call it only while the
 * Arc's registered target lane is active.
 */
export class XRAboutArcHandGestureResolver {
    resolve(handState) {
        let validCount = 0;
        for (let i = 0; i < REQUIRED_JOINTS.length; i++)
            validCount += Number(validJoint(handState, REQUIRED_JOINTS[i]) !== null);

        const r0 = chainExtensionRatio(handState, FINGER_CHAINS[0]);
        const r1 = chainExtensionRatio(handState, FINGER_CHAINS[1]);
        const r2 = chainExtensionRatio(handState, FINGER_CHAINS[2]);
        const r3 = chainExtensionRatio(handState, FINGER_CHAINS[3]);
        const meanExtension = (r0 + r1 + r2 + r3) * 0.25;

        const indexMeta = validJoint(handState, "index-finger-metacarpal");
        const pinkyMeta = validJoint(handState, "pinky-finger-metacarpal");
        const indexTip = validJoint(handState, "index-finger-tip");
        const pinkyTip = validJoint(handState, "pinky-finger-tip");
        const thumbTip = validJoint(handState, "thumb-tip");
        const palmWidth = Math.max(0.035, distance(indexMeta, pinkyMeta));
        const tipSpan = distance(indexTip, pinkyTip) / palmWidth;
        const thumbGap = distance(thumbTip, indexTip) / palmWidth;

        const geometryReady = validCount === REQUIRED_JOINTS.length
            && handState?.capabilities?.palmValid === true
            && handState?.hasPriority === true;
        const openPalm = geometryReady
            && handState?.pinch !== true
            && meanExtension >= PROFILE.minMeanExtensionRatio
            && tipSpan >= PROFILE.minTipSpanPalmWidths
            && thumbGap >= PROFILE.minThumbGapPalmWidths;

        return openPalm
            ? XR_ABOUT_ARC_HAND_GESTURE_PHASE.OPEN_PALM
            : XR_ABOUT_ARC_HAND_GESTURE_PHASE.DORMANT;
    }
}
