export const OFFICIAL_DOM_PRESENTER_EVENT_SOURCE = 'jamos-internal-transition-owner';
export function getDOMPresenterPauseResumeDetail(event) {
    try {
        const detail = event?.detail;
        if (detail && typeof detail === 'object')
            return detail;
    }
    catch { }
    return {};
}
export function getDOMPresenterEventOwner(eventOrDetail) {
    const detail = eventOrDetail instanceof Event ? getDOMPresenterPauseResumeDetail(eventOrDetail) : eventOrDetail;
    return String(detail.name ?? detail.owner ?? '').trim();
}
export function isOfficialDOMPresenterPauseResumeEvent(event) {
    const detail = getDOMPresenterPauseResumeDetail(event);
    return detail.source === OFFICIAL_DOM_PRESENTER_EVENT_SOURCE;
}
export function reportBlockedDOMPresenterPauseResumeEvent(action, event, reason = 'missing-official-source-token') {
    try {
        console.warn('[JamOS DOM Presenter Event Guard] blocked unofficial event', {
            action,
            reason,
            detail: getDOMPresenterPauseResumeDetail(event),
        });
    }
    catch { }
}
export function createOfficialDOMPresenterPauseResumeEvent(action, owner, reason) {
    const eventName = action === 'pause' ? 'jamos:dom-presenter-pause' : 'jamos:dom-presenter-resume';
    const normalizedOwner = String(owner || '').trim();
    return new CustomEvent(eventName, {
        detail: {
            name: normalizedOwner,
            owner: normalizedOwner,
            reason: String(reason || `official-dom-presenter-${action}`),
            source: OFFICIAL_DOM_PRESENTER_EVENT_SOURCE,
        },
    });
}
export function dispatchOfficialDOMPresenterPause(owner, reason) {
    try {
        window.dispatchEvent(createOfficialDOMPresenterPauseResumeEvent('pause', owner, reason));
    }
    catch { }
}
export function dispatchOfficialDOMPresenterResume(owner, reason) {
    try {
        window.dispatchEvent(createOfficialDOMPresenterPauseResumeEvent('resume', owner, reason));
    }
    catch { }
}
