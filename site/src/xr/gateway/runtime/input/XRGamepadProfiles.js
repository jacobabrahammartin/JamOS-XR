const QUEST_TOUCH = Object.freeze({
    id: "quest-touch",
    axisX: 2,
    axisY: 3,
    fallbackAxisX: 0,
    fallbackAxisY: 1,
    triggerButton: 0,
    gripButton: 1,
    thumbstickButton: 3,
    primaryButton: 4,
    secondaryButton: 5,
});
const GENERIC = Object.freeze({
    ...QUEST_TOUCH,
    id: "generic-trigger-squeeze-thumbstick",
});
const QUEST_PROFILE_MARKERS = [
    "oculus-touch",
    "meta-quest-touch",
    "quest-touch",
];
export function resolveGamepadProfile(profiles) {
    const normalized = profiles.map((profile) => profile.toLowerCase());
    if (normalized.some((profile) => QUEST_PROFILE_MARKERS.some((marker) => profile.includes(marker)))) {
        return QUEST_TOUCH;
    }
    return GENERIC;
}
function axis(frame, preferred, fallback) {
    const preferredValue = frame.axes[preferred];
    if (preferredValue !== undefined)
        return Number.isFinite(preferredValue) ? preferredValue : 0;
    const fallbackValue = frame.axes[fallback];
    return fallbackValue !== undefined && Number.isFinite(fallbackValue) ? fallbackValue : 0;
}
function pressed(frame, index) {
    var _a;
    return ((_a = frame.buttons[index]) === null || _a === void 0 ? void 0 : _a.pressed) === true;
}
export function mapRawGamepad(_hand, profiles, frame) {
    const mapping = resolveGamepadProfile(profiles);
    return {
        x: axis(frame, mapping.axisX, mapping.fallbackAxisX),
        y: axis(frame, mapping.axisY, mapping.fallbackAxisY),
        trigger: pressed(frame, mapping.triggerButton),
        grip: pressed(frame, mapping.gripButton),
        thumbstick: pressed(frame, mapping.thumbstickButton),
        primary: pressed(frame, mapping.primaryButton),
        secondary: pressed(frame, mapping.secondaryButton),
    };
}
