// @ts-check
import { jamosKeyboardPreferences } from './JamOSKeyboardPreferences.js?v=pwa-liquid-keyboard-swipe-repair1';

// #region Native JamOS System Config keyboard accordion
const SECTIONS = Object.freeze([
    ['typing', 'Typing & Recognition'],
    ['appearance', 'Keyboard Appearance'],
    ['trail', 'Liquid Swipe Trail'],
    ['physics', 'Contact Surface Physics'],
    ['editing', 'Editing & Shortcuts'],
]);

const MATERIALS = Object.freeze([
    ['original', 'Original JamOS'], ['subtle', 'Subtle Liquid'],
    ['water', '3D Clear Water'], ['glass', '3D Blurred Liquid Glass'],
]);
const TRAILS = Object.freeze([
    ['none', 'No visible trail'], ...MATERIALS.slice(1),
]);

/**
 * Mounts directly into the existing scrollable System Config body.
 * No independent settings modal and no dependency on the search result index.
 * @param {HTMLElement} container
 * @param {typeof jamosKeyboardPreferences} store
 * @returns {() => void}
 */
export function mountKeyboardPreferences(container, store = jamosKeyboardPreferences) {
    const root = document.createElement('details');
    root.className = 'jamos-keyboard-preferences-accordion';
    try { root.open = globalThis.localStorage?.getItem('jamxr.keyboard-controls-open') === '1'; } catch { }
    const onOpenChange = () => {
        try { globalThis.localStorage?.setItem('jamxr.keyboard-controls-open', root.open ? '1' : '0'); } catch { }
    };
    root.addEventListener('toggle', onOpenChange);

    const summary = document.createElement('summary');
    summary.textContent = 'Keyboard & Typing';
    root.appendChild(summary);
    const hint = document.createElement('p');
    hint.className = 'jamos-keyboard-settings-hint';
    hint.textContent = 'Preserve the original JamOS keyboard. Turn swipe recognition, liquid materials, and keyboard effects on or off independently.';
    root.appendChild(hint);

    /** @type {Map<string, HTMLInputElement|HTMLSelectElement>} */
    const bindings = new Map();
    const createGroup = (key, title) => {
        const section = document.createElement('details');
        section.className = 'jamos-keyboard-settings-group';
        section.open = key === 'typing';
        const heading = document.createElement('summary');
        heading.textContent = title;
        section.appendChild(heading);
        root.appendChild(section);
        return section;
    };

    const addToggle = (group, key, label) => {
        const row = document.createElement('label');
        row.className = 'jamos-keyboard-settings-row';
        const name = document.createElement('span');
        name.textContent = label;
        const field = document.createElement('input');
        field.type = 'checkbox';
        field.dataset.keyboardSetting = key;
        field.addEventListener('change', () => store.update({ [key]: field.checked }));
        row.append(name, field);
        group.appendChild(row);
        bindings.set(key, field);
    };

    const addSelect = (group, key, label, choices) => {
        const row = document.createElement('label');
        row.className = 'jamos-keyboard-settings-row';
        const name = document.createElement('span');
        name.textContent = label;
        const select = document.createElement('select');
        select.dataset.keyboardSetting = key;
        choices.forEach(([value, text]) => select.add(new Option(text, value)));
        select.addEventListener('change', () => store.update({ [key]: select.value }));
        row.append(name, select);
        group.appendChild(row);
        bindings.set(key, select);
    };

    /** @type {Map<string, HTMLInputElement>} */
    const numeric = new Map();
    const addRange = (group, key, label) => {
        const row = document.createElement('label');
        row.className = 'jamos-keyboard-settings-range';
        const name = document.createElement('span');
        name.textContent = label;
        const range = document.createElement('input');
        range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1';
        const number = document.createElement('input');
        number.type = 'number'; number.min = '0'; number.max = '100'; number.step = '1';
        number.setAttribute('aria-label', label + ' percentage');
        const commit = raw => store.update({ [key]: Math.max(0, Math.min(100, Number(raw))) / 100 });
        range.addEventListener('input', () => commit(range.value));
        number.addEventListener('change', () => commit(number.value));
        row.append(name, range, number);
        group.appendChild(row);
        bindings.set(key, range);
        numeric.set(key, number);
    };

    const groups = new Map(SECTIONS.map(([key, label]) => [key, createGroup(key, label)]));
    const typing = groups.get('typing');
    addToggle(typing, 'swipeEnabled', 'Swipe typing alongside tap typing');
    addToggle(typing, 'hybridEnabled', 'Hybrid tap and swipe composition');
    addToggle(typing, 'automaticSpacing', 'Automatic spacing');
    addToggle(typing, 'contextualRecognition', 'Contextual word recognition');
    addToggle(typing, 'visibleSuggestions', 'Visible word suggestions');
    addToggle(typing, 'nextWordPrediction', 'Next-word predictions');
    addToggle(typing, 'automaticCorrection', 'Automatic spelling correction');

    const appearance = groups.get('appearance');
    addSelect(appearance, 'appearance', 'Key material', MATERIALS);

    const trail = groups.get('trail');
    addSelect(trail, 'trailMaterial', 'Swipe trail material', TRAILS);
    addRange(trail, 'viscosity', 'Trail viscosity');

    const physics = groups.get('physics');
    addToggle(physics, 'contactRipplesEnabled', 'Contained key-contact ripples');
    [['volume','Liquid volume'], ['refraction','Refraction strength'], ['blur','Glass blur'],
        ['elasticity','Key elasticity'], ['rippleAmplitude','Ripple amplitude'],
        ['rippleSpeed','Ripple speed'], ['waveDamping','Wave damping']]
        .forEach(([key, label]) => addRange(physics, key, label));

    const editing = groups.get('editing');
    addToggle(editing, 'escShortcutsEnabled', 'ESC editing shortcuts');
    addToggle(editing, 'spacebarScrubEnabled', 'Spacebar caret scrubbing (text fields)');
    addToggle(editing, 'backspaceGestureEnabled', 'Backspace word deletion');

    const note = document.createElement('p');
    note.className = 'jamos-keyboard-settings-hint';
    note.textContent = 'The existing JamOS sun/moon artwork and search-card navigation remain unchanged. This section affects the browser keyboard; native immersive XR input is separate.';
    root.appendChild(note);

    const restore = document.createElement('button');
    restore.type = 'button';
    restore.className = 'jamos-keyboard-settings-restore';
    restore.textContent = 'Restore keyboard defaults';
    restore.addEventListener('click', () => store.reset());
    root.appendChild(restore);

    const unsubscribe = store.subscribe(snapshot => {
        bindings.forEach((field, key) => {
            const value = snapshot[key];
            if (field instanceof HTMLSelectElement) field.value = String(value);
            else if (field.type === 'checkbox') field.checked = value === true;
            else field.value = String(Math.round(Number(value) * 100));
            const counterpart = numeric.get(key);
            if (counterpart) counterpart.value = String(Math.round(Number(value) * 100));
        });
    });
    container.appendChild(root);
    return () => {
        unsubscribe();
        root.removeEventListener('toggle', onOpenChange);
        root.remove();
    };
}
// #endregion
