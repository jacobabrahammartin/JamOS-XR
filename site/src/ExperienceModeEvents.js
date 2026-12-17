export const JAMOS_EXPERIENCE_EVENT_TUTORIAL_SELECTED = 'jamos:experience:tutorial-selected';
export const JAMOS_EXPERIENCE_EVENT_AUTONOMOUS_SELECTED = 'jamos:experience:autonomous-selected';
export const JAMOS_EXPERIENCE_EVENT_OFF_SELECTED = 'jamos:experience:off-selected';
export const JAMOS_EXPERIENCE_EVENTS = {
    tutorialSelected: JAMOS_EXPERIENCE_EVENT_TUTORIAL_SELECTED,
    autonomousSelected: JAMOS_EXPERIENCE_EVENT_AUTONOMOUS_SELECTED,
    offSelected: JAMOS_EXPERIENCE_EVENT_OFF_SELECTED,
};
let lastExplicitExperienceEvent = null;
export function dispatchJamOSExplicitExperienceMode(mode, detail = {}) {
    const eventName = mode === 'tutorial'
        ? JAMOS_EXPERIENCE_EVENT_TUTORIAL_SELECTED
        : mode === 'automated'
            ? JAMOS_EXPERIENCE_EVENT_AUTONOMOUS_SELECTED
            : JAMOS_EXPERIENCE_EVENT_OFF_SELECTED;
    const payload = {
        ...detail,
        mode,
        explicitExperienceEvent: true,
        eventName,
    };
    lastExplicitExperienceEvent = {
        eventName,
        mode,
        reason: String(detail.reason ?? detail.source ?? 'unspecified'),
        source: String(detail.source ?? 'unspecified'),
        at: Date.now(),
    };
    try {
        window.dispatchEvent(new CustomEvent(eventName, { detail: payload }));
    }
    catch { }
}
export function getJamOSExplicitExperienceEventReport() {
    return {
        eventContract: 'three-explicit-events-no-broad-runtime-authority',
        tutorialEvent: JAMOS_EXPERIENCE_EVENT_TUTORIAL_SELECTED,
        autonomousEvent: JAMOS_EXPERIENCE_EVENT_AUTONOMOUS_SELECTED,
        offEvent: JAMOS_EXPERIENCE_EVENT_OFF_SELECTED,
        lastExplicitExperienceEvent,
    };
}
