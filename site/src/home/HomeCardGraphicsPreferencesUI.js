import { HOME_CARD_IDS, HOME_CARD_LABELS, homeCardPreferences, homeCardPreset } from './HomeCardPreferences.js';

// #region Native controls within the existing System Config panel
export function mountHomeCardGraphicsPreferences(container, store = homeCardPreferences) {
    const accordion = document.createElement('details');
    accordion.className = 'home-card-graphics-preferences-accordion';
    accordion.open = localStorage.getItem('jamxr.home-card-graphics-open') === '1';
    accordion.addEventListener('toggle', () => localStorage.setItem('jamxr.home-card-graphics-open', accordion.open ? '1' : '0'));
    const summary = document.createElement('summary');
    summary.textContent = 'Home Card Graphics';
    accordion.append(summary);
    const section = document.createElement('fieldset');
    section.className = 'home-card-graphics-preferences';
    const legend = document.createElement('legend');
    legend.textContent = 'Home Card Graphics Settings';
    section.append(legend);
    const hint = document.createElement('p');
    hint.textContent = 'Choose the original cards or the new artwork. Your More card keeps its existing icons.';
    section.append(hint);
    const controls = new Map();
    const addChoice = (key, labelText, choices, commit) => {
        const row = document.createElement('label');
        row.className = 'home-card-graphics-choice';
        const label = document.createElement('span');
        label.textContent = labelText;
        const select = document.createElement('select');
        select.dataset.homeGraphicControl = key;
        Object.entries(choices).forEach(([text, value]) => select.add(new Option(text, value)));
        select.addEventListener('change', () => commit(select.value));
        row.append(label, select);
        section.append(row);
        controls.set(key, select);
    };
    addChoice('preset', 'Presentation', { Original: 'original', Enhanced: 'enhanced', Custom: 'custom' }, value => store.setPreset(value));
    controls.get('preset').querySelector('option[value="custom"]').disabled = Boolean(1);
    HOME_CARD_IDS.forEach(id => addChoice(id, HOME_CARD_LABELS[id], { Original: 'original', Enhanced: 'enhanced' }, value => store.setCard(id, value)));
    addChoice('motion', 'Animation', { 'Focus driven': 'focus-driven', 'Animated while focused': 'animated', Static: 'static' }, value => store.setMotion(value));
    addChoice('portraitPalette', 'Portrait wave color', { 'JamOS cyan': 'cyan', Spectrum: 'spectrum' }, value => store.setPortraitPalette(value));
    const restore = document.createElement('button');
    restore.type = 'button';
    restore.textContent = 'Restore original Home cards';
    restore.addEventListener('click', () => store.reset());
    section.append(restore);
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    section.append(status);
    const sync = snapshot => {
        controls.get('preset').value = homeCardPreset(snapshot);
        HOME_CARD_IDS.forEach(id => { controls.get(id).value = snapshot.cards[id]; });
        controls.get('motion').value = snapshot.motion;
        controls.get('portraitPalette').value = snapshot.portraitPalette;
        status.textContent = `${HOME_CARD_IDS.filter(id => snapshot.cards[id] === 'enhanced').length} of 5 card enhancements enabled. Reduced motion overrides animation.`;
    };
    sync(store.getSnapshot());
    const unsubscribe = store.subscribe(sync);
    accordion.append(section);
    container.append(accordion);
    return () => { unsubscribe(); accordion.remove(); };
}
// #endregion
