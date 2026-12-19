// #region --- Authored orb choreography, independent of presentation/layout ---
export const WELCOME_ORB_REVEAL_SECONDS = .6;

export function createWelcomeOrbEntrance({ gravity, floorHeight, startHeight, bounce }, poolRadius, sphereRadius = 1.2) {
    const floor = floorHeight + sphereRadius;
    const acceleration = -gravity;
    const fallDuration = Math.sqrt(2 * (startHeight - floor) / acceleration);
    const bounceSpeed = acceleration * fallDuration * bounce;
    const bounceDuration = 2 * bounceSpeed / acceleration;
    const impactAt = WELCOME_ORB_REVEAL_SECONDS + fallDuration;
    const completeAt = impactAt + Math.max(bounceDuration, poolRadius / 25);
    return Object.freeze({ floor, startHeight, acceleration, bounceSpeed, bounceDuration, fallDuration, impactAt, completeAt });
}

export function sampleWelcomeOrbEntrance(timeline, seconds) {
    const t = Math.max(0, seconds);
    const age = Math.max(0, t - timeline.impactAt);
    const fallAge = Math.max(0, t - WELCOME_ORB_REVEAL_SECONDS);
    const bounceAge = Math.min(age, timeline.bounceDuration);
    const phase = t < WELCOME_ORB_REVEAL_SECONDS ? "revealing"
        : t < timeline.impactAt ? "falling"
        : t < timeline.completeAt ? "impact" : "settled";
    const y = phase === "revealing" ? timeline.startHeight
        : phase === "falling" ? timeline.startHeight - .5 * timeline.acceleration * fallAge * fallAge
        : Math.max(timeline.floor, timeline.floor + timeline.bounceSpeed * bounceAge - .5 * timeline.acceleration * bounceAge * bounceAge);
    return { phase, y, impactAge: age };
}
// #endregion

// #region --- Rendered-frame clock ---
export function welcomePresentationDelta(previousTimestamp, timestamp) {
    return previousTimestamp === null ? 0 : Math.min(.1, Math.max(0, (timestamp - previousTimestamp) / 1000));
}
// #endregion
