/**
 * XR Browser navigation authority.
 *
 * The Quest Browser surface has one committed card index. Visual damping,
 * pointer hover, joystick stepping, and activation all consume this same
 * integer authority; animated CardRail coordinates never decide selection.
 */
const NAVIGATION_STATUS = Object.freeze({
    COMMITTED: 'committed',
    UNCHANGED: 'unchanged',
    REJECTED: 'rejected',
});

const DEFAULT_SNAPSHOT = Object.freeze({
    route: 'home',
    layout: 'rail',
    length: 0,
    focusIndex: 0,
    revision: 0,
    source: 'boot',
});

function normalizeRoute(route) {
    const value = String(route ?? 'home').trim().replace(/^#\/?/, '').replace(/^\/+/, '');
    return value || 'home';
}

function normalizeLayout(layout) {
    return layout === 'grid' ? 'grid' : 'rail';
}

function normalizeLength(length) {
    const value = Number(length);
    return Number.isInteger(value) ? Math.max(0, value) : 0;
}

function normalizeIndex(index, length) {
    const value = Number(index);
    const maxIndex = Math.max(0, length - 1);
    return Number.isInteger(value)
        ? Math.min(maxIndex, Math.max(0, value))
        : null;
}

function createResult(status, index, previousIndex, revision, source) {
    return Object.freeze({
        status,
        index,
        previousIndex,
        revision,
        source: String(source ?? 'unknown'),
    });
}

export class XRBrowserNavigationAuthority {
    #snapshot = DEFAULT_SNAPSHOT;

    configure({ route = 'home', layout = 'rail', length = 0, focusIndex = 0, source = 'configure' } = {}) {
        const nextRoute = normalizeRoute(route);
        const nextLayout = normalizeLayout(layout);
        const nextLength = normalizeLength(length);
        const nextFocusIndex = normalizeIndex(focusIndex, nextLength) ?? 0;
        const current = this.#snapshot;
        const unchanged = current.route === nextRoute
            && current.layout === nextLayout
            && current.length === nextLength
            && current.focusIndex === nextFocusIndex;
        const revision = unchanged ? current.revision : current.revision + 1;
        this.#snapshot = Object.freeze({
            route: nextRoute,
            layout: nextLayout,
            length: nextLength,
            focusIndex: nextFocusIndex,
            revision,
            source: String(source ?? 'configure'),
        });
        return this.getSnapshot();
    }

    commitExact(index, source = 'commit') {
        const current = this.#snapshot;
        const nextIndex = normalizeIndex(index, current.length);
        switch (nextIndex) {
            case null:
                return createResult(NAVIGATION_STATUS.REJECTED, current.focusIndex, current.focusIndex, current.revision, source);
            default: {
                const status = nextIndex === current.focusIndex
                    ? NAVIGATION_STATUS.UNCHANGED
                    : NAVIGATION_STATUS.COMMITTED;
                const revision = status === NAVIGATION_STATUS.COMMITTED
                    ? current.revision + 1
                    : current.revision;
                this.#snapshot = Object.freeze({
                    ...current,
                    focusIndex: nextIndex,
                    revision,
                    source: String(source ?? 'commit'),
                });
                return createResult(status, nextIndex, current.focusIndex, revision, source);
            }
        }
    }

    step(delta, source = 'step') {
        const direction = Math.sign(Number(delta) || 0);
        switch (direction) {
            case 0:
                return createResult(
                    NAVIGATION_STATUS.UNCHANGED,
                    this.#snapshot.focusIndex,
                    this.#snapshot.focusIndex,
                    this.#snapshot.revision,
                    source,
                );
            default:
                return this.commitExact(this.#snapshot.focusIndex + direction, source);
        }
    }

    getFocusIndex() {
        return this.#snapshot.focusIndex;
    }

    getSnapshot() {
        return Object.freeze({ ...this.#snapshot });
    }

    getStatus() {
        return NAVIGATION_STATUS;
    }
}
