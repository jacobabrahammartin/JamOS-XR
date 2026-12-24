// #region Project presentation preference
const KEY = 'jamxr.project-overlay-icons.v1';
const choices = new Map([['hidden', 'hidden'], ['shown', 'shown']]);
let overlayIcons = 'hidden';
try { overlayIcons = choices.get(localStorage.getItem(KEY)) ?? 'hidden'; } catch {}
export const getProjectOverlayIcons = () => overlayIcons;
export function setProjectOverlayIcons(value) {
    overlayIcons = choices.get(value) ?? 'hidden';
    try { localStorage.setItem(KEY, overlayIcons); } catch {}
}
export function mountProjectPresentationPreferences(container) {
    const accordion = document.createElement('details');
    accordion.className = 'home-card-graphics-preferences-accordion';
    const summary = document.createElement('summary');
    summary.textContent = 'Project Presentation';
    const row = document.createElement('label');
    row.className = 'home-card-graphics-choice';
    const label = document.createElement('span');
    label.textContent = 'Project overlay icons';
    const select = document.createElement('select');
    select.add(new Option('Hidden', 'hidden'));
    select.add(new Option('Shown', 'shown'));
    select.value = getProjectOverlayIcons();
    select.addEventListener('change', () => setProjectOverlayIcons(select.value));
    row.append(label, select);
    accordion.append(summary, row);
    container.append(accordion);
    return () => accordion.remove();
}
// #endregion
