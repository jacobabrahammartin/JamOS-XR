function cleanRoute(value) {
    return String(value || 'home').replace(/^\/+/, '') || 'home';
}
function titleCase(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
}
function routeStep(route) {
    if (route === 'about') {
        return {
            kind: 'step',
            id: 'route-about',
            number: 5,
            heading: 'About timeline',
            text: 'Aim at a year or timeline entry to focus the spatial arc. The immersive Arc Spine owns this view.',
            gapAfterRows: 1,
        };
    }
    if (route === 'projects') {
        return {
            kind: 'step',
            id: 'route-projects',
            number: 5,
            heading: 'Projects',
            text: 'Select project cards and folders with controller rays. Media and utility controls remain XR native.',
            gapAfterRows: 1,
        };
    }
    if (route === 'settings') {
        return {
            kind: 'step',
            id: 'route-settings',
            number: 5,
            heading: 'Settings',
            text: 'Use the spatial settings and accessibility controls instead of browser overlay controls.',
            gapAfterRows: 1,
        };
    }
    return {
        kind: 'step',
        id: `route-${route}`,
        number: 5,
        heading: `${titleCase(route)} context`,
        text: `The ${titleCase(route)} view follows the active immersive Jam OS owner chain and current spatial focus.`,
        gapAfterRows: 1,
    };
}
/** Builds semantic, row-addressable copy without coupling it to any presenter. */
export function createXROperatingInstructionsDocument(context = {}) {
    const route = cleanRoute(context.route);
    const layout = context.layout === 'grid' ? 'grid' : 'rail';
    return {
        id: `xr-operating-instructions-${route}-${layout}`,
        revision: Math.max(0, Math.floor(context.revision ?? 1)),
        blocks: [
            {
                kind: 'text',
                id: 'current-context',
                text: `${titleCase(route)} route - ${titleCase(layout)} layout`,
                style: 'secondary',
                alignment: 'center',
                gapAfterRows: 1,
            },
            {
                kind: 'step',
                id: 'orientation',
                number: 1,
                heading: 'Orientation',
                text: 'This authored panel and its text are fully immersive XR surfaces.',
                gapAfterRows: 1,
            },
            {
                kind: 'step',
                id: 'controller-rays',
                number: 2,
                heading: 'Select',
                text: 'Aim either controller ray at an available XR control and press the trigger.',
                gapAfterRows: 1,
            },
            {
                kind: 'step',
                id: 'layout-navigation',
                number: 3,
                heading: 'Navigate',
                text: `Use the thumbstick to move row by row here. Switch rail and grid from the immersive layout control. Current layout is ${layout}.`,
                gapAfterRows: 1,
            },
            {
                kind: 'step',
                id: 'xr-controls',
                number: 4,
                heading: 'XR controls',
                text: 'Back, audio, accessibility, media, tutorial, and autonomous guidance remain owned by XR surfaces.',
                gapAfterRows: 1,
            },
            routeStep(route),
            {
                kind: 'step',
                id: 'close-reopen',
                number: 6,
                heading: 'Close and reopen',
                text: 'Select Operating Instructions again to untype and close this panel. Reopening starts the typing sequence again.',
                gapAfterRows: 0.5,
            },
        ],
    };
}
