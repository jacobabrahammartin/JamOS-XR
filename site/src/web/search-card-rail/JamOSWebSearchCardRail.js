// @ts-check
// PASS69.477 — Jam OS Web Search Card Rail migration + mobile landscape hardening.
// DOM/CSS compositor owns finite animation interpolation; the controller owns no
// requestAnimationFrame, update(dt), tick, frame counter, elapsed-time sampler or interval.

import { buildJamOSSearchLandingEntries } from '../../search/JamOSSearchIndex.js';
import { JAMOS_SEARCH_INPUT_EVENT, JamOSSearchController } from '../../search/JamOSSearchController.js';
import { JAMOS_SEARCH_STATUS } from '../../search/JamOSSearchResolver.js';
import { JAMOS_SEARCH_TX_EFFECT } from '../../search/JamOSSearchTransaction.js';
import { resolveCenteredWindow, resolveWebSearchCardRailPose } from './WebSearchCardRailPoseResolver.js';
import {
    WEB_SEARCH_RAIL_EFFECT,
    WEB_SEARCH_RAIL_EVENT,
    WEB_SEARCH_RAIL_LIFECYCLE,
    WebSearchCardRailLifecycleMachine,
} from './WebSearchCardRailLifecycleMachine.js';

const SEARCH_LAYOUT = Object.freeze({ RAIL: 'rail', GRID: 'grid' });
const SEARCH_THEME = Object.freeze({ DARK: 'dark', LIGHT: 'light' });
const SEARCH_INPUT_MODE = Object.freeze({ JAMOS: 'jamos', SYSTEM: 'system' });
const VOICE_STATE = Object.freeze({ IDLE: 'idle', LISTENING: 'listening', UNSUPPORTED: 'unsupported' });
const ACTIVE_LIFECYCLES = new Set([WEB_SEARCH_RAIL_LIFECYCLE.OPENING, WEB_SEARCH_RAIL_LIFECYCLE.READY]);
const MAX_RESULT_CARDS = 7;
// Measured alpha extent across the native GIF animation.
const BADGE_VISIBLE_BOTTOM_RATIO = 144 / 250;
const BADGE_VISIBLE_CENTER_RATIO = 122 / 250;
const ACTIVATOR_ANCHOR_GAP_PX = 8;

const SVG_SEARCH = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.4"></circle><path d="M15.4 15.4 21 21"></path></svg>`;
const SVG_MIC = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v4M8.5 21h7"></path></svg>`;
const SVG_KEYBOARD = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"></rect><path d="M5 9h1M8 9h1M11 9h1M14 9h1M17 9h2M5 12h1M8 12h1M11 12h1M14 12h1M17 12h2M6 16h12"></path></svg>`;
const SVG_BACK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"></path></svg>`;
const SVG_PANEL_PAIR = `<svg viewBox="0 0 28 18" aria-hidden="true"><rect x="2" y="3" width="10" height="12" rx="1.5"></rect><rect x="16" y="3" width="10" height="12" rx="1.5"></rect></svg>`;
const SVG_MOON = `<svg viewBox="0 0 52 52" aria-hidden="true"><path d="M35.7 37.6c-11.3 3.7-22.9-4.6-22.9-16.5 0-7.9 5.1-14.8 12.6-17.1-3.4 4.4-4.4 10.4-2.2 15.7 2.5 6.2 8.3 10.2 14.8 10.5-0.5 2.6-1.3 5-2.3 7.4Z"></path></svg>`;
const SVG_SUN = `<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="9"></circle><path d="M26 3v8M26 41v8M3 26h8M41 26h8M9.7 9.7l5.7 5.7M36.6 36.6l5.7 5.7M42.3 9.7l-5.7 5.7M15.4 36.6l-5.7 5.7"></path></svg>`;

function key(code, label, value = '', units = 1, action = 'append') {
    return Object.freeze({ code, label, value, units, action });
}

const LEFT_ROWS = Object.freeze([
    Object.freeze([key('Escape', 'ESC', '', 1.25, 'escape'), key('F1', 'F1', '', 1), key('F2', 'F2', '', 1), key('F3', 'F3', '', 1), key('F4', 'F4', '', 1)]),
    Object.freeze([key('Backquote', '`', '`'), key('Digit1', '1', '1'), key('Digit2', '2', '2'), key('Digit3', '3', '3'), key('Digit4', '4', '4'), key('Digit5', '5', '5')]),
    Object.freeze([key('Tab', 'TAB', '', 1.3, 'noop'), key('KeyQ', 'Q', 'q'), key('KeyW', 'W', 'w'), key('KeyE', 'E', 'e'), key('KeyR', 'R', 'r'), key('KeyT', 'T', 't')]),
    Object.freeze([key('CapsLock', 'CAPS', '', 1.45, 'noop'), key('KeyA', 'A', 'a'), key('KeyS', 'S', 's'), key('KeyD', 'D', 'd'), key('KeyF', 'F', 'f'), key('KeyG', 'G', 'g')]),
    Object.freeze([key('ShiftLeft', 'SHIFT', '', 1.7, 'noop'), key('KeyZ', 'Z', 'z'), key('KeyX', 'X', 'x'), key('KeyC', 'C', 'c'), key('KeyV', 'V', 'v'), key('KeyB', 'B', 'b')]),
    Object.freeze([key('ControlLeft', 'CTRL', '', 1.35, 'noop'), key('MetaLeft', 'WIN', '', 1.2, 'noop'), key('AltLeft', 'ALT', '', 1.2, 'noop'), key('Fn', 'FN', '', 1, 'noop')]),
]);

const CENTER_LEFT_ROWS = Object.freeze([
    Object.freeze([key('F5', 'F5', '', 1, 'noop'), key('F6', 'F6', '', 1, 'noop'), key('F7', 'F7', '', 1, 'noop'), key('F8', 'F8', '', 1, 'noop')]),
    Object.freeze([key('Digit6', '6', '6'), key('Digit7', '7', '7'), key('Digit8', '8', '8'), key('Digit9', '9', '9')]),
    Object.freeze([key('KeyY', 'Y', 'y'), key('KeyU', 'U', 'u'), key('KeyI', 'I', 'i'), key('KeyO', 'O', 'o')]),
    Object.freeze([key('KeyH', 'H', 'h'), key('KeyJ', 'J', 'j'), key('KeyK', 'K', 'k'), key('KeyL', 'L', 'l')]),
    Object.freeze([key('KeyN', 'N', 'n'), key('KeyM', 'M', 'm'), key('Comma', ',', ','), key('Period', '.', '.')]),
    Object.freeze([key('AltRight', 'ALT', '', 1.15, 'noop'), key('Space', 'SPACE', ' ', 3.15, 'append')]),
]);

const CENTER_RIGHT_ROWS = Object.freeze([
    Object.freeze([key('F9', 'F9', '', 1, 'noop'), key('F10', 'F10', '', 1, 'noop'), key('F11', 'F11', '', 1, 'noop'), key('F12', 'F12', '', 1, 'noop')]),
    Object.freeze([key('Digit0', '0', '0'), key('Minus', '-', '-'), key('Equal', '=', '='), key('Backspace', 'BACKSPACE', '', 1.9, 'backspace')]),
    Object.freeze([key('KeyP', 'P', 'p'), key('BracketLeft', '[', '['), key('BracketRight', ']', ']'), key('Backslash', '\\', '\\')]),
    Object.freeze([key('Semicolon', ';', ';'), key('Quote', "'", "'"), key('Enter', 'ENTER', '', 2.0, 'commit')]),
    Object.freeze([key('Slash', '/', '/'), key('ShiftRight', 'SHIFT', '', 2.15, 'noop')]),
    Object.freeze([key('ContextMenu', 'MENU', '', 1.15, 'noop'), key('ControlRight', 'CTRL', '', 1.35, 'noop')]),
]);

const RIGHT_ROWS = Object.freeze([
    Object.freeze([key('PrintScreen', 'PRTSC', '', 1.25, 'noop'), key('Insert', 'INS', '', 1, 'noop'), key('Delete', 'DEL', '', 1, 'backspace')]),
    Object.freeze([key('Home', 'HOME', '', 1, 'noop'), key('End', 'END', '', 1, 'noop'), key('PageUp', 'PGUP', '', 1, 'noop'), key('NumLock', 'NUM', '', 1, 'noop'), key('NumpadDivide', '/', '/'), key('NumpadMultiply', '*', '*'), key('NumpadSubtract', '-', '-')]),
    Object.freeze([key('PageDown', 'PGDN', '', 1, 'noop'), key('ArrowUp', '↑', '', 1, 'previous'), key('Numpad7', '7', '7'), key('Numpad8', '8', '8'), key('Numpad9', '9', '9'), key('NumpadAdd', '+', '+', 1.1, 'append')]),
    Object.freeze([key('ArrowLeft', '←', '', 1, 'previous'), key('ArrowDown', '↓', '', 1, 'next'), key('ArrowRight', '→', '', 1, 'next'), key('Numpad4', '4', '4'), key('Numpad5', '5', '5'), key('Numpad6', '6', '6')]),
    Object.freeze([key('Numpad1', '1', '1'), key('Numpad2', '2', '2'), key('Numpad3', '3', '3'), key('NumpadEnter', 'ENTER', '', 1.6, 'commit')]),
    Object.freeze([key('Numpad0', '0', '0', 2.1, 'append'), key('NumpadDecimal', '.', '.', 1, 'append')]),
]);

function createButton(className, label, html) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', label);
    button.innerHTML = html;
    return button;
}

export class JamOSWebSearchCardRail {
    constructor(options = {}) {
        this.entries = Array.from(options.entries ?? []);
        this.landingEntries = buildJamOSSearchLandingEntries(this.entries);
        this.entriesByRoute = new Map();
        for (const entry of this.entries) {
            const group = this.entriesByRoute.get(entry.route) ?? [];
            group.push(entry);
            this.entriesByRoute.set(entry.route, group);
        }
        this.getActiveRoute = options.getActiveRoute ?? (() => 'home');
        this.onEffects = options.onEffects ?? (() => undefined);
        this.onPresentationAcquire = options.onPresentationAcquire ?? (() => undefined);
        this.onPresentationReleaseStart = options.onPresentationReleaseStart ?? (() => undefined);
        this.onPresentationReleased = options.onPresentationReleased ?? (() => undefined);
        this.onSound = options.onSound ?? (() => undefined);
        this.canOpen = options.canOpen ?? (() => true);
        this.activatorAnchor = options.activatorAnchor ?? null;
        this.onWindowGeometryChanged = () => this.syncActivatorAnchor();
        this.onActivatorAnchorTransition = () => this.syncActivatorAnchor();
        this.lifecycle = new WebSearchCardRailLifecycleMachine();
        this.layoutMode = SEARCH_LAYOUT.RAIL;
        this.themeMode = SEARCH_THEME.DARK;
        this.inputMode = SEARCH_INPUT_MODE.JAMOS;
        this.voiceState = VOICE_STATE.IDLE;
        this.visibleEntries = this.landingEntries.slice();
        this.activeResultIndex = 0;
        this.keyButtonsByCode = new Map();
        this.keyButtonsByValue = new Map();
        this.recognition = null;
        this.keyboardPointerGestures = new Map();
        this.railPointerGestures = new Map();

        this.controller = new JamOSSearchController(this.entries, {
            getActiveRoute: this.getActiveRoute,
            onResolution: (result) => this.renderResolution(result),
            onEffects: (effects) => this.onEffects(effects),
        });

        this.buildDOM();
        this.installEvents();
        this.renderResolution({ resolution: this.controller.getResolution() });
    }

    buildDOM() {
        this.activator = createButton('jamos-search-rail-activator', 'Search JamOS cards', SVG_SEARCH);
        this.activator.id = 'jamos-search-card-rail-open';
        this.activator.setAttribute('data-jamos-dom-only', 'true');
        document.body.appendChild(this.activator);

        this.root = document.createElement('section');
        this.root.id = 'jamos-web-search-card-rail';
        this.root.className = 'jamos-web-search-card-rail';
        this.root.hidden = true;
        this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.CLOSED;
        this.root.dataset.layout = this.layoutMode;
        this.root.dataset.theme = this.themeMode;
        this.root.dataset.inputMode = this.inputMode;
        this.root.setAttribute('data-jamos-dom-only', 'true');
        this.root.setAttribute('role', 'dialog');
        this.root.setAttribute('aria-modal', 'true');
        this.root.setAttribute('aria-label', 'JamOS Search Card Rail');
        this.root.tabIndex = -1;

        const shell = document.createElement('div');
        shell.className = 'jamos-search-shell';
        this.root.appendChild(shell);

        const searchBar = document.createElement('div');
        searchBar.className = 'jamos-search-bar';
        searchBar.innerHTML = `<span class="jamos-search-prefix">${SVG_SEARCH}</span>`;
        this.searchInput = document.createElement('input');
        this.searchInput.type = 'search';
        this.searchInput.inputMode = 'none';
        this.searchInput.setAttribute('inputmode', 'none');
        this.searchInput.autocomplete = 'off';
        this.searchInput.setAttribute('autocapitalize', 'off');
        this.searchInput.enterKeyHint = 'search';
        this.searchInput.spellcheck = false;
        this.searchInput.readOnly = true;
        this.searchInput.tabIndex = -1;
        this.searchInput.setAttribute('aria-readonly', 'true');
        this.searchInput.placeholder = 'Search JamOS';
        this.searchInput.setAttribute('aria-label', 'Search JamOS');
        searchBar.appendChild(this.searchInput);
        this.micButton = createButton('jamos-search-inline-btn jamos-search-mic', 'Voice search', SVG_MIC);
        this.systemKeyboardButton = createButton('jamos-search-inline-btn jamos-search-system-keyboard', 'Use system keyboard', SVG_KEYBOARD);
        this.clearButton = createButton('jamos-search-inline-btn jamos-search-clear', 'Clear search', '<span aria-hidden="true">×</span>');
        searchBar.append(this.micButton, this.systemKeyboardButton, this.clearButton);
        shell.appendChild(searchBar);

        const railControls = document.createElement('div');
        railControls.className = 'jamos-search-rail-controls';
        this.previousButton = createButton('jamos-search-small-control', 'Previous search result', SVG_PANEL_PAIR);
        this.layoutButton = createButton('jamos-search-layout-control', 'Switch to grid search results', '<span>Switch to Grid</span>');
        this.nextButton = createButton('jamos-search-small-control', 'Next search result', SVG_PANEL_PAIR);
        railControls.append(this.previousButton, this.layoutButton, this.nextButton);
        shell.appendChild(railControls);

        this.railViewport = document.createElement('div');
        this.railViewport.className = 'jamos-search-rail-viewport';
        this.railDeck = document.createElement('div');
        this.railDeck.className = 'jamos-search-rail-deck';
        this.searchStatus = document.createElement('div');
        this.searchStatus.className = 'jamos-search-status';
        this.searchStatus.innerHTML = `<span class="jamos-search-status-glyph">${SVG_SEARCH}</span><span class="jamos-search-status-text"></span>`;
        this.railViewport.append(this.railDeck, this.searchStatus);
        shell.appendChild(this.railViewport);

        this.backButton = createButton('jamos-search-back-control', 'Close Search Card Rail', SVG_BACK);
        shell.appendChild(this.backButton);

        this.themeControl = document.createElement('div');
        this.themeControl.className = 'jamos-search-theme-control';
        this.moonButton = createButton('jamos-search-theme-btn jamos-search-moon', 'Dark mode', SVG_MOON);
        const divider = document.createElement('span');
        divider.className = 'jamos-search-theme-divider';
        this.sunButton = createButton('jamos-search-theme-btn jamos-search-sun', 'Light mode', SVG_SUN);
        this.themeControl.append(this.moonButton, divider, this.sunButton);
        shell.appendChild(this.themeControl);

        this.keyboard = document.createElement('div');
        this.keyboard.className = 'jamos-search-keyboard';
        this.keyboard.setAttribute('aria-label', 'JamOS segmented search keyboard');
        // The center book hinge owns two leaves. Each leaf carries its already-folded
        // outer wing, so the second-stage book close genuinely folds the complete
        // compact keyboard package around the invisible vertical center line.
        this.keyboard.appendChild(this.buildBookLeaf('left', CENTER_LEFT_ROWS, LEFT_ROWS));
        this.keyboard.appendChild(this.buildBookLeaf('right', CENTER_RIGHT_ROWS, RIGHT_ROWS));
        shell.appendChild(this.keyboard);

        document.body.appendChild(this.root);
        this.setupVoiceRecognition();
    }

    buildWing(side, rows) {
        const panel = document.createElement('div');
        panel.className = `jamos-search-keyboard-panel jamos-search-keyboard-wing jamos-search-keyboard-wing-${side}`;
        panel.dataset.segment = side;
        for (const row of rows)
            panel.appendChild(this.buildKeyRow(row));
        return panel;
    }

    buildBookLeaf(side, centerRows, wingRows) {
        const leaf = document.createElement('div');
        leaf.className = `jamos-search-keyboard-book-leaf jamos-search-keyboard-book-leaf-${side}`;
        leaf.dataset.bookLeaf = side;
        const centerHalf = document.createElement('div');
        centerHalf.className = `jamos-search-keyboard-book-half jamos-search-keyboard-book-${side}`;
        centerHalf.dataset.segment = 'center';
        for (const row of centerRows)
            centerHalf.appendChild(this.buildKeyRow(row));
        const wing = this.buildWing(side, wingRows);
        if (side === 'left')
            leaf.append(wing, centerHalf);
        else
            leaf.append(centerHalf, wing);
        return leaf;
    }

    buildKeyRow(keys) {
        const row = document.createElement('div');
        row.className = 'jamos-search-key-row';
        for (const def of keys) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'jamos-search-key';
            button.textContent = def.label;
            button.dataset.code = def.code;
            button.dataset.action = def.action;
            button.dataset.value = def.value;
            button.style.setProperty('--key-units', String(def.units));
            button.setAttribute('aria-label', def.label);
            row.appendChild(button);
            if (!this.keyButtonsByCode.has(def.code))
                this.keyButtonsByCode.set(def.code, []);
            this.keyButtonsByCode.get(def.code).push(button);
            if (def.value) {
                const k = String(def.value).toLowerCase();
                if (!this.keyButtonsByValue.has(k))
                    this.keyButtonsByValue.set(k, []);
                this.keyButtonsByValue.get(k).push(button);
            }
        }
        return row;
    }

    installEvents() {
        this.activator.addEventListener('click', () => this.open('activator'));
        this.backButton.addEventListener('click', () => this.close('back-control'));
        this.clearButton.addEventListener('click', () => this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.CLEAR, source: { kind: 'clear-control' } }));
        this.previousButton.addEventListener('click', () => this.moveResultSelection(-1));
        this.nextButton.addEventListener('click', () => this.moveResultSelection(1));
        this.layoutButton.addEventListener('click', () => this.toggleLayout());
        this.moonButton.addEventListener('click', () => this.setTheme(SEARCH_THEME.DARK));
        this.sunButton.addEventListener('click', () => this.setTheme(SEARCH_THEME.LIGHT));
        this.systemKeyboardButton.addEventListener('click', () => this.toggleInputMode());
        this.micButton.addEventListener('click', () => this.toggleVoice());
        this.searchInput.addEventListener('input', () => {
            if (this.inputMode !== SEARCH_INPUT_MODE.SYSTEM)
                return;
            this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value: this.searchInput.value, source: { kind: 'system-keyboard' } });
        });
        this.searchInput.addEventListener('search', () => this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value: this.searchInput.value, source: { kind: 'system-search' } }));
        this.searchInput.addEventListener('pointerdown', (event) => {
            if (this.inputMode !== SEARCH_INPUT_MODE.JAMOS)
                return;
            // JamOS keyboard mode intentionally keeps the browser input unfocused so
            // touch devices do not summon the OS keyboard unless the user explicitly
            // selects System Keyboard mode.
            event.preventDefault();
            this.searchInput.blur();
        });

        this.searchInput.addEventListener('beforeinput', (event) => {
            if (this.inputMode === SEARCH_INPUT_MODE.JAMOS)
                event.preventDefault();
        });
        this.searchInput.addEventListener('focus', () => {
            if (this.inputMode !== SEARCH_INPUT_MODE.JAMOS)
                return;
            this.searchInput.blur();
            this.root.focus?.({ preventScroll: true });
        });

        this.keyboard.addEventListener('pointerdown', (event) => {
            const keyEl = event.target?.closest?.('.jamos-search-key');
            if (!keyEl)
                return;
            this.keyboardPointerGestures.set(event.pointerId, Object.freeze({
                status: 'tracking',
                keyEl,
                startX: event.clientX,
                startY: event.clientY,
            }));
            keyEl.classList.add('is-pressed');
        });
        this.keyboard.addEventListener('pointermove', (event) => {
            const gesture = this.keyboardPointerGestures.get(event.pointerId);
            if (!gesture || gesture.status !== 'tracking')
                return;
            if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) <= 12)
                return;
            gesture.keyEl?.classList?.remove('is-pressed');
            this.keyboardPointerGestures.set(event.pointerId, Object.freeze({ ...gesture, status: 'cancelled' }));
        });
        this.keyboard.addEventListener('pointerup', (event) => {
            const gesture = this.keyboardPointerGestures.get(event.pointerId);
            this.keyboardPointerGestures.delete(event.pointerId);
            const keyEl = event.target?.closest?.('.jamos-search-key');
            gesture?.keyEl?.classList?.remove('is-pressed');
            if (!gesture || gesture.status !== 'tracking' || keyEl !== gesture.keyEl)
                return;
            this.activateVirtualKey(keyEl.dataset.action, keyEl.dataset.value, keyEl.dataset.code);
        });
        this.keyboard.addEventListener('pointercancel', (event) => {
            const gesture = this.keyboardPointerGestures.get(event.pointerId);
            gesture?.keyEl?.classList?.remove('is-pressed');
            this.keyboardPointerGestures.delete(event.pointerId);
        });

        this.railDeck.addEventListener('pointerdown', (event) => {
            const card = event.target?.closest?.('.jamos-search-result-card');
            if (!card)
                return;
            const index = Number(card.dataset.resultIndex);
            this.activeResultIndex = Number.isInteger(index) ? index : 0;
            this.updateResultSelectionVisuals();
            this.railPointerGestures.set(event.pointerId, Object.freeze({
                status: 'tracking',
                card,
                startX: event.clientX,
                startY: event.clientY,
            }));
        });
        this.railDeck.addEventListener('pointermove', (event) => {
            const gesture = this.railPointerGestures.get(event.pointerId);
            if (!gesture || gesture.status !== 'tracking')
                return;
            if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) <= 14)
                return;
            this.railPointerGestures.set(event.pointerId, Object.freeze({ ...gesture, status: 'cancelled' }));
        });
        this.railDeck.addEventListener('pointerup', (event) => {
            const gesture = this.railPointerGestures.get(event.pointerId);
            this.railPointerGestures.delete(event.pointerId);
            const card = event.target?.closest?.('.jamos-search-result-card');
            if (!gesture || gesture.status !== 'tracking' || card !== gesture.card)
                return;
            const index = Number(card.dataset.resultIndex);
            const entry = this.visibleEntries[index];
            if (!entry)
                return;
            this.activeResultIndex = Number.isInteger(index) ? index : 0;
            this.updateResultSelectionVisuals();
            this.controller.commitEntry(entry);
        });
        this.railDeck.addEventListener('pointercancel', (event) => this.railPointerGestures.delete(event.pointerId));
        this.railDeck.addEventListener('focusin', (event) => {
            const card = event.target?.closest?.('.jamos-search-result-card');
            if (!card)
                return;
            const index = Number(card.dataset.resultIndex);
            this.activeResultIndex = Number.isInteger(index) ? index : 0;
            this.updateResultSelectionVisuals();
        });
        this.railDeck.addEventListener('click', (event) => {
            // Pointer activation is resolved by the qualified pointer gesture above.
            // detail===0 preserves keyboard/assistive/programmatic button activation
            // without double-committing synthesized pointer clicks.
            if (event.detail !== 0)
                return;
            const card = event.target?.closest?.('.jamos-search-result-card');
            if (!card)
                return;
            const index = Number(card.dataset.resultIndex);
            const entry = this.visibleEntries[index];
            if (!entry)
                return;
            this.activeResultIndex = Number.isInteger(index) ? index : 0;
            this.updateResultSelectionVisuals();
            this.controller.commitEntry(entry);
        });
        this.railDeck.addEventListener('pointerover', (event) => {
            if (event.pointerType === 'touch')
                return;
            const card = event.target?.closest?.('.jamos-search-result-card');
            if (!card)
                return;
            this.activeResultIndex = Number(card.dataset.resultIndex) || 0;
            this.updateResultSelectionVisuals();
        });

        window.addEventListener('keydown', (event) => this.handlePhysicalKeyDown(event), { capture: true });
        window.addEventListener('keyup', (event) => this.handlePhysicalKeyUp(event), { capture: true });
        window.addEventListener('resize', this.onWindowGeometryChanged, { passive: true });
        window.addEventListener('orientationchange', this.onWindowGeometryChanged, { passive: true });
        this.activatorAnchor?.addEventListener?.('load', this.onWindowGeometryChanged);
        this.activatorAnchor?.addEventListener?.('transitionrun', this.onActivatorAnchorTransition);
        this.activatorAnchor?.addEventListener?.('transitionend', this.onActivatorAnchorTransition);
        this.activatorAnchor?.addEventListener?.('transitioncancel', this.onActivatorAnchorTransition);
        this.keyboard.addEventListener('transitionend', (event) => this.handleKeyboardTransitionEnd(event));
        this.syncActivatorAnchor();
    }

    syncActivatorAnchor() {
        if (!this.activator || !this.activatorAnchor)
            return Object.freeze({ accepted: false, reason: 'missing-activator-anchor' });
        const anchor = this.activatorAnchor;
        const rect = anchor.getBoundingClientRect?.();
        const inlineTop = Number.parseFloat(anchor.style?.top || '');
        const inlineWidth = Number.parseFloat(anchor.style?.width || '');
        const inlineOffset = Number.parseFloat(anchor.style?.marginLeft || '') || 0;
        const inlineLeft = String(anchor.style?.left || '').trim();
        const top = Number.isFinite(inlineTop) ? inlineTop : Number(rect?.top || 0);
        const width = Number.isFinite(inlineWidth) && inlineWidth > 0 ? inlineWidth : Number(rect?.width || 0);
        let centerX = Number(rect?.left || 0) + Number(rect?.width || 0) * 0.5;
        if (inlineLeft.endsWith('%')) {
            const percentage = Number.parseFloat(inlineLeft);
            if (Number.isFinite(percentage))
                centerX = window.innerWidth * percentage / 100 + inlineOffset;
        }
        else if (inlineLeft.endsWith('px')) {
            const px = Number.parseFloat(inlineLeft);
            if (Number.isFinite(px))
                centerX = px + inlineOffset;
        }
        const visibleBottom = top + width * BADGE_VISIBLE_BOTTOM_RATIO;
        const compactLandscape = window.matchMedia('(orientation: landscape) and (max-height: 480px) and (pointer: coarse)').matches;
        const size = this.activator.offsetWidth || 38;
        // Compact landscape has room beside the badge. Keep the search
        // target out of the vertical card-title and navigation stack.
        const desiredX = compactLandscape ? centerX + width * 0.5 + size * 0.5 + 6 : centerX;
        const desiredTop = compactLandscape ? top + width * BADGE_VISIBLE_CENTER_RATIO - size * 0.5 : visibleBottom + ACTIVATOR_ANCHOR_GAP_PX;
        const maxTop = Math.max(6, window.innerHeight - (this.activator.offsetHeight || 40) - 6);
        const targetX = Math.max(size * 0.5 + 6, Math.min(window.innerWidth - size * 0.5 - 6, desiredX));
        const targetTop = Math.max(6, Math.min(maxTop, desiredTop));
        this.activator.style.left = `${Math.round(targetX)}px`;
        this.activator.style.top = `${Math.round(targetTop)}px`;
        return Object.freeze({ accepted: true, centerX: targetX, top: targetTop });
    }

    setupVoiceRecognition() {
        const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
        if (typeof Recognition !== 'function') {
            this.voiceState = VOICE_STATE.UNSUPPORTED;
            this.micButton.disabled = true;
            this.micButton.title = 'Voice typing is not supported by this browser';
            return;
        }
        this.recognition = new Recognition();
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
        this.recognition.lang = document.documentElement.lang || 'en-US';
        this.recognition.onresult = (event) => {
            const transcript = Array.from(event.results ?? [])
                .map((result) => result?.[0]?.transcript ?? '')
                .join(' ')
                .trim();
            this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value: transcript, source: { kind: 'voice' } });
        };
        this.recognition.onend = () => this.setVoiceState(VOICE_STATE.IDLE);
        this.recognition.onerror = () => this.setVoiceState(VOICE_STATE.IDLE);
    }

    toggleVoice() {
        const actions = Object.freeze({
            [VOICE_STATE.IDLE]: () => {
                this.setVoiceState(VOICE_STATE.LISTENING);
                try { this.recognition?.start?.(); }
                catch { this.setVoiceState(VOICE_STATE.IDLE); }
            },
            [VOICE_STATE.LISTENING]: () => {
                try { this.recognition?.stop?.(); }
                catch { }
                this.setVoiceState(VOICE_STATE.IDLE);
            },
            [VOICE_STATE.UNSUPPORTED]: () => undefined,
        });
        actions[this.voiceState]?.();
    }

    setVoiceState(state) {
        this.voiceState = state;
        this.micButton.dataset.voiceState = state;
        this.micButton.setAttribute('aria-pressed', state === VOICE_STATE.LISTENING ? 'true' : 'false');
    }

    open(reason = 'open') {
        if (!this.canOpen())
            return Object.freeze({ accepted: false, reason: 'surface-not-eligible' });
        const result = this.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.OPEN);
        this.applyLifecycleEffects(result.effects, reason);
        return result;
    }

    close(reason = 'close') {
        const result = this.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.CLOSE);
        this.applyLifecycleEffects(result.effects, reason);
        return result;
    }

    applyLifecycleEffects(effects, reason) {
        const handlers = Object.freeze({
            [WEB_SEARCH_RAIL_EFFECT.MOUNT]: () => {
                this.root.hidden = false;
                this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.OPENING;
                document.body.classList.add('jamos-search-card-rail-active');
                this.controller.reset({ kind: 'search-open' });
                this.inputMode = SEARCH_INPUT_MODE.JAMOS;
                this.syncInputMode();
                this.onPresentationAcquire(reason);
                void this.root.offsetWidth;
            },
            [WEB_SEARCH_RAIL_EFFECT.ACTIVATE]: () => {
                this.root.classList.remove('is-closing');
                this.root.classList.add('is-deployed');
                this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.OPENING;
                if (matchMedia('(prefers-reduced-motion: reduce)').matches)
                    this.finishOpenTransition();
            },
            [WEB_SEARCH_RAIL_EFFECT.BEGIN_CLOSE]: () => {
                this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.CLOSING;
                this.root.classList.add('is-closing');
                this.root.classList.remove('is-deployed');
                this.clearPressedKeys();
                this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.CANCEL });
                try { this.recognition?.abort?.(); } catch { }
                this.setVoiceState(this.recognition ? VOICE_STATE.IDLE : VOICE_STATE.UNSUPPORTED);
                this.onPresentationReleaseStart(reason);
                if (matchMedia('(prefers-reduced-motion: reduce)').matches)
                    this.finishCloseTransition();
            },
            [WEB_SEARCH_RAIL_EFFECT.UNMOUNT]: () => {
                this.root.hidden = true;
                this.root.classList.remove('is-closing', 'is-deployed');
                this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.CLOSED;
                document.body.classList.remove('jamos-search-card-rail-active');
                this.searchInput.blur();
                this.onPresentationReleased(reason);
            },
        });
        for (const effect of effects)
            handlers[effect]?.();
    }

    handleKeyboardTransitionEnd(event) {
        const state = this.lifecycle.getState();
        const openingSentinel = event.target?.classList?.contains('jamos-search-keyboard-wing-right') && event.propertyName === 'transform';
        const closingSentinel = event.target === this.keyboard && event.propertyName === 'transform';
        const completions = Object.freeze({
            [WEB_SEARCH_RAIL_LIFECYCLE.OPENING]: () => openingSentinel && this.finishOpenTransition(),
            [WEB_SEARCH_RAIL_LIFECYCLE.CLOSING]: () => closingSentinel && this.finishCloseTransition(),
        });
        completions[state]?.();
    }

    finishOpenTransition() {
        const result = this.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.OPEN_COMPLETE);
        this.root.dataset.lifecycle = result.state;
    }

    finishCloseTransition() {
        const result = this.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.CLOSE_COMPLETE);
        this.applyLifecycleEffects(result.effects, 'transition-complete');
    }

    isOpen() {
        return ACTIVE_LIFECYCLES.has(this.lifecycle.getState());
    }

    getLifecycleState() {
        return this.lifecycle.getState();
    }

    setTheme(theme) {
        this.themeMode = theme === SEARCH_THEME.LIGHT ? SEARCH_THEME.LIGHT : SEARCH_THEME.DARK;
        this.root.dataset.theme = this.themeMode;
        this.moonButton.setAttribute('aria-pressed', this.themeMode === SEARCH_THEME.DARK ? 'true' : 'false');
        this.sunButton.setAttribute('aria-pressed', this.themeMode === SEARCH_THEME.LIGHT ? 'true' : 'false');
        this.onSound('theme');
    }

    toggleLayout() {
        this.layoutMode = this.layoutMode === SEARCH_LAYOUT.RAIL ? SEARCH_LAYOUT.GRID : SEARCH_LAYOUT.RAIL;
        this.root.dataset.layout = this.layoutMode;
        const label = this.layoutMode === SEARCH_LAYOUT.RAIL ? 'Switch to Grid' : 'Switch to Rail';
        this.layoutButton.querySelector('span').textContent = label;
        this.layoutButton.setAttribute('aria-label', `${label} search results`);
        this.renderVisibleEntries();
        this.onSound('layout');
    }

    toggleInputMode() {
        this.inputMode = this.inputMode === SEARCH_INPUT_MODE.JAMOS ? SEARCH_INPUT_MODE.SYSTEM : SEARCH_INPUT_MODE.JAMOS;
        this.syncInputMode();
        this.onSound('input-mode');
    }

    syncInputMode() {
        this.root.dataset.inputMode = this.inputMode;
        const system = this.inputMode === SEARCH_INPUT_MODE.SYSTEM;
        this.searchInput.readOnly = !system;
        this.searchInput.inputMode = system ? 'search' : 'none';
        this.searchInput.setAttribute('inputmode', system ? 'search' : 'none');
        this.searchInput.tabIndex = system ? 0 : -1;
        this.searchInput.setAttribute('aria-readonly', system ? 'false' : 'true');
        this.systemKeyboardButton.setAttribute('aria-pressed', system ? 'true' : 'false');
        this.systemKeyboardButton.setAttribute('aria-label', system ? 'Use JamOS keyboard' : 'Use system keyboard');
        if (system) {
            this.searchInput.focus({ preventScroll: true });
            try { this.searchInput.setSelectionRange(this.searchInput.value.length, this.searchInput.value.length); } catch { }
        }
        else {
            this.searchInput.blur();
            this.root.focus?.({ preventScroll: true });
        }
    }

    renderResolution(result) {
        const resolution = result?.resolution ?? this.controller.getResolution();
        this.searchInput.value = this.controller.getQuery();
        const status = resolution?.status ?? JAMOS_SEARCH_STATUS.EMPTY;
        const renderers = Object.freeze({
            [JAMOS_SEARCH_STATUS.EMPTY]: () => {
                this.visibleEntries = this.landingEntries.slice();
                this.activeResultIndex = 0;
                this.setStatus('', false);
            },
            [JAMOS_SEARCH_STATUS.AMBIGUOUS]: () => {
                this.visibleEntries = Array.from(resolution.matches ?? []).slice(0, MAX_RESULT_CARDS);
                this.activeResultIndex = 0;
                this.setStatus(`${resolution.matches?.length ?? 0} matches`, false);
            },
            [JAMOS_SEARCH_STATUS.UNIQUE]: () => {
                const routeEntries = this.entriesByRoute.get(resolution.entry?.route) ?? [resolution.entry].filter(Boolean);
                const focus = Math.max(0, routeEntries.findIndex((entry) => entry.id === resolution.entry?.id));
                this.visibleEntries = resolveCenteredWindow(routeEntries, focus, MAX_RESULT_CARDS);
                this.activeResultIndex = Math.max(0, this.visibleEntries.findIndex((entry) => entry.id === resolution.entry?.id));
                this.setStatus('', false);
            },
            [JAMOS_SEARCH_STATUS.NO_MATCH]: () => {
                this.visibleEntries = [];
                this.activeResultIndex = 0;
                this.setStatus('No matching JamOS card', true);
            },
        });
        renderers[status]?.();
        this.root.dataset.searchStatus = status;
        this.renderVisibleEntries();
    }

    setStatus(text, visible) {
        this.searchStatus.classList.toggle('is-visible', !!visible);
        const textEl = this.searchStatus.querySelector('.jamos-search-status-text');
        if (textEl)
            textEl.textContent = text;
    }

    renderVisibleEntries() {
        const fragment = document.createDocumentFragment();
        const count = this.visibleEntries.length;
        this.visibleEntries.forEach((entry, index) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'jamos-search-result-card';
            card.dataset.resultIndex = String(index);
            card.dataset.entryId = entry.id;
            card.setAttribute('aria-label', `${entry.title}, ${entry.sectionTitle || entry.route}`);
            const pose = resolveWebSearchCardRailPose(index, count, { maxVisible: MAX_RESULT_CARDS });
            card.style.setProperty('--rail-z', `${pose.z.toFixed(2)}px`);
            card.style.setProperty('--rail-y', `${pose.y.toFixed(2)}px`);
            card.style.setProperty('--rail-yaw', `${pose.yawDeg.toFixed(2)}deg`);
            card.style.setProperty('--rail-roll', `${pose.rollDeg.toFixed(2)}deg`);
            card.style.setProperty('--rail-scale', pose.scale.toFixed(4));
            card.innerHTML = `
                <span class="jamos-search-card-section">${this.escape(entry.sectionTitle || entry.route)}</span>
                <span class="jamos-search-card-title">${this.escape(entry.title)}</span>
                <span class="jamos-search-card-sub">${this.escape(entry.subTitle || entry.description || '')}</span>
            `;
            fragment.appendChild(card);
        });
        this.railDeck.replaceChildren(fragment);
        this.updateResultSelectionVisuals();
    }

    updateResultSelectionVisuals() {
        const cards = this.railDeck.querySelectorAll('.jamos-search-result-card');
        cards.forEach((card, index) => card.classList.toggle('is-active', index === this.activeResultIndex));
    }

    moveResultSelection(delta) {
        if (!this.visibleEntries.length)
            return;
        this.activeResultIndex = (this.activeResultIndex + delta + this.visibleEntries.length) % this.visibleEntries.length;
        this.updateResultSelectionVisuals();
        const active = this.railDeck.querySelector(`.jamos-search-result-card[data-result-index="${this.activeResultIndex}"]`);
        active?.focus?.({ preventScroll: true });
        this.onSound('navigate');
    }

    commitActiveResult() {
        const entry = this.visibleEntries[this.activeResultIndex];
        return entry ? this.controller.commitEntry(entry) : this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.COMMIT });
    }

    activateVirtualKey(action, value, code) {
        const actions = Object.freeze({
            append: () => this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.APPEND, value, source: { kind: 'jamos-keyboard' } }),
            backspace: () => this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.BACKSPACE, source: { kind: 'jamos-keyboard' } }),
            commit: () => this.commitActiveResult(),
            escape: () => this.close('keyboard-escape'),
            previous: () => this.moveResultSelection(-1),
            next: () => this.moveResultSelection(1),
            noop: () => undefined,
        });
        actions[action]?.();
        this.pulseKeyVisual(code, value);
        if (action !== 'noop')
            this.onSound('key');
    }

    handlePhysicalKeyDown(event) {
        if (!this.isOpen())
            return;
        this.setKeyVisual(event.code, event.key, true);
        const systemTyping = this.inputMode === SEARCH_INPUT_MODE.SYSTEM && document.activeElement === this.searchInput;
        const shortcut = event.ctrlKey || event.metaKey || event.altKey;
        if (systemTyping) {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopImmediatePropagation();
                this.close('physical-escape');
            }
            if (event.key === 'Enter') {
                event.preventDefault();
                event.stopImmediatePropagation();
                this.commitActiveResult();
            }
            return;
        }
        // The Search Card Rail owns the keyboard lane while its JamOS keyboard is
        // active. Prevent owned keystrokes from leaking into the base CardRail,
        // developer hotkeys, or route controls underneath the search workspace.
        event.stopImmediatePropagation();
        event.preventDefault();
        const handlers = Object.freeze({
            Backspace: () => this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.BACKSPACE, source: { kind: 'physical-keyboard' } }),
            Delete: () => this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.BACKSPACE, source: { kind: 'physical-keyboard' } }),
            Enter: () => this.commitActiveResult(),
            Escape: () => this.close('physical-escape'),
            ArrowLeft: () => this.moveResultSelection(-1),
            ArrowRight: () => this.moveResultSelection(1),
            ArrowUp: () => this.moveResultSelection(-1),
            ArrowDown: () => this.moveResultSelection(1),
            Tab: () => this.root.focus?.({ preventScroll: true }),
        });
        const special = handlers[event.key];
        if (special) {
            event.preventDefault();
            special();
            return;
        }
        if (!shortcut && event.key.length === 1) {
            event.preventDefault();
            this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.APPEND, value: event.key, source: { kind: 'physical-keyboard' } });
        }
    }

    handlePhysicalKeyUp(event) {
        if (!this.isOpen())
            return;
        const systemTyping = this.inputMode === SEARCH_INPUT_MODE.SYSTEM && document.activeElement === this.searchInput;
        if (!systemTyping)
            event.stopImmediatePropagation();
        this.setKeyVisual(event.code, event.key, false);
    }

    setKeyVisual(code, value, pressed) {
        const targets = [
            ...(this.keyButtonsByCode.get(String(code || '')) ?? []),
            ...(this.keyButtonsByValue.get(String(value || '').toLowerCase()) ?? []),
        ];
        for (const target of new Set(targets))
            target.classList.toggle('is-pressed', !!pressed);
    }

    pulseKeyVisual(code, value) {
        this.setKeyVisual(code, value, true);
        const targets = [
            ...(this.keyButtonsByCode.get(String(code || '')) ?? []),
            ...(this.keyButtonsByValue.get(String(value || '').toLowerCase()) ?? []),
        ];
        // Pointer click itself provides the finite press/release state. Removing
        // immediately here prevents a stale pressed visual without any timer.
        for (const target of new Set(targets))
            target.classList.remove('is-pressed');
    }

    clearPressedKeys() {
        this.keyboard.querySelectorAll('.jamos-search-key.is-pressed').forEach((keyEl) => keyEl.classList.remove('is-pressed'));
        this.keyboardPointerGestures.clear();
        this.railPointerGestures.clear();
    }

    notifyRouteReady(route) {
        return this.controller.notifyRouteReady(route);
    }

    getDiagnostics() {
        return Object.freeze({
            lifecycle: this.lifecycle.getState(),
            layoutMode: this.layoutMode,
            themeMode: this.themeMode,
            inputMode: this.inputMode,
            voiceState: this.voiceState,
            query: this.controller.getQuery(),
            resolution: this.controller.getResolution(),
            transaction: this.controller.transaction.getState(),
            indexedEntryCount: this.entries.length,
            developerToolsSearchable: this.entries.some((entry) => String(entry.title).toLowerCase() === 'developer tools'),
            perFrameControllerWork: false,
        });
    }

    escape(value) {
        const div = document.createElement('div');
        div.textContent = String(value ?? '');
        return div.innerHTML;
    }

    dispose() {
        try { this.recognition?.abort?.(); } catch { }
        try { window.removeEventListener('resize', this.onWindowGeometryChanged); } catch { }
        try { window.removeEventListener('orientationchange', this.onWindowGeometryChanged); } catch { }
        try { this.activatorAnchor?.removeEventListener?.('load', this.onWindowGeometryChanged); } catch { }
        try { this.activatorAnchor?.removeEventListener?.('transitionrun', this.onActivatorAnchorTransition); } catch { }
        try { this.activatorAnchor?.removeEventListener?.('transitionend', this.onActivatorAnchorTransition); } catch { }
        try { this.activatorAnchor?.removeEventListener?.('transitioncancel', this.onActivatorAnchorTransition); } catch { }
        this.root?.remove?.();
        this.activator?.remove?.();
    }
}

export { JAMOS_SEARCH_TX_EFFECT };
