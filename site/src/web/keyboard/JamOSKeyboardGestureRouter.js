// @ts-check
// #region Keyboard-only gesture arbitration and bounded pointer acquisition
const MAX_POINTS = 160;
const TAP_SLOP_PX = 12;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * A gesture is classified once. A word swipe never becomes a tap upon release,
 * and a drag beginning on a navigation control cannot insert a word.
 */
export class JamOSKeyboardGestureRouter {
    /** @param {PointerEvent} event @param {HTMLElement} key @param {object} preferences @param {{welcomeCaretAvailable?:boolean}} context */
    begin(event, key, preferences, context = {}) {
        const point = this.sample(event);
        return {
            status: 'contact',
            keyEl: key,
            code: key.dataset.code ?? '',
            action: key.dataset.action ?? '',
            pointerId: event.pointerId,
            first: point,
            last: point,
            points: [point],
            preferences,
            welcomeCaretAvailable: context.welcomeCaretAvailable === true,
        };
    }

    /** @param {PointerEvent} event */
    sample(event) {
        return { x: event.clientX, y: event.clientY, t: event.timeStamp, pressure: clamp(Number(event.pressure) || .5, 0, 1) };
    }

    /** @param {ReturnType<JamOSKeyboardGestureRouter['begin']>} session @param {PointerEvent} event */
    move(session, event) {
        if (session.status === 'cancelled') return session;
        const events = event.getCoalescedEvents?.() ?? [];
        const incoming = events.length ? events : [event];
        for (const item of incoming) {
            const point = this.sample(item);
            if (distance(point, session.last) < 2) continue;
            session.last = point;
            if (session.points.length < MAX_POINTS) session.points.push(point);
            else session.points[MAX_POINTS - 1] = point;
        }
        const traveled = distance(session.first, session.last);
        if (session.status === 'contact' && traveled > TAP_SLOP_PX) {
            const prefs = session.preferences;
            const actions = {
                word: prefs.swipeEnabled && /^Key[A-Z]$/.test(session.code),
                shortcut: prefs.escShortcutsEnabled && session.code === 'Escape',
                scrub: prefs.spacebarScrubEnabled && session.welcomeCaretAvailable && session.code === 'Space',
                delete: prefs.backspaceGestureEnabled && session.code === 'Backspace',
            };
            session.status = Object.entries(actions).find(([, active]) => active)?.[0] ?? 'cancelled';
        }
        return session;
    }

    /** @param {ReturnType<JamOSKeyboardGestureRouter['begin']>} session @param {PointerEvent} event */
    finish(session, event) {
        this.move(session, event);
        const kind = session.status === 'contact' ? 'tap' : session.status;
        return Object.freeze({ kind, points: session.points.slice(), code: session.code, startKey: session.keyEl,
            deltaX: session.last.x - session.first.x, deltaY: session.last.y - session.first.y });
    }

    /** @param {ReturnType<JamOSKeyboardGestureRouter['begin']>} session */
    cancel(session) {
        session.status = 'cancelled';
        return session;
    }
}
// #endregion
