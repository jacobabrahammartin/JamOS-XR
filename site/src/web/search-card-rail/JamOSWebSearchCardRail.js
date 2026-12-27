// @ts-check
// PASS69.477 — Jam OS Web Search Card Rail migration + mobile landscape hardening.
// DOM/CSS compositor owns finite animation interpolation; the controller owns no
// requestAnimationFrame, update(dt), tick, frame counter, elapsed-time sampler or interval.

import { buildJamOSSearchLandingEntries, JAMOS_SEARCH_ENTRY_KIND } from '../../search/JamOSSearchIndex.js?v=section-search-7';
import { JAMOS_SEARCH_INPUT_EVENT, JamOSSearchController } from '../../search/JamOSSearchController.js?v=search-selection-10';
import { jamosKeyboardPreferences } from '../keyboard/JamOSKeyboardPreferences.js?v=keyboard-responsive-layout-1';
import { JamOSSwipeDecoder, resolveKeyboardLetterGeometry, resolveKeyboardCompositionLiteral, getKeyboardNextWordCandidates, getKeyboardLiteralCorrection } from '../keyboard/JamOSSwipeDecoder.js?v=keyboard-trail-surface-3';
import { JamOSKeyboardGestureRouter } from '../keyboard/JamOSKeyboardGestureRouter.js?v=keyboard-interaction-1';
import { JamOSKeyboardLiquidVisuals } from '../keyboard/JamOSKeyboardLiquidVisuals.js?v=keyboard-interaction-1';
import { JamOSKeyboardPointerSession } from '../keyboard/JamOSKeyboardPointerSession.js?v=keyboard-interaction-1';
import '../../input/JamOSInteractionSurface.js?v=keyboard-interaction-1';
import { JAMOS_SEARCH_STATUS } from '../../search/JamOSSearchResolver.js?v=section-search-7';
import { JAMOS_SEARCH_TX_EFFECT, JAMOS_SEARCH_SELECTION_DISPOSITION } from '../../search/JamOSSearchTransaction.js?v=search-selection-10';
import { JamOSVoiceSearchSession, VOICE_STATE } from './JamOSVoiceSearchSession.js?v=voice-search-6';
import { resolveCenteredWindow, resolveWebSearchCardRailPose, resolveSearchDepthArch } from './WebSearchCardRailPoseResolver.js?v=spatial-search-9.1';
import {
    WEB_SEARCH_RAIL_EFFECT,
    WEB_SEARCH_RAIL_EVENT,
    WEB_SEARCH_RAIL_LIFECYCLE,
    WebSearchCardRailLifecycleMachine,
} from './WebSearchCardRailLifecycleMachine.js';

const SEARCH_LAYOUT = Object.freeze({ RAIL: 'rail', GRID: 'grid' });
const SEARCH_CURVATURE = Object.freeze({ ORIGINAL: 'original', ARCH: 'arch' });
const SEARCH_THEME = Object.freeze({ DARK: 'dark', LIGHT: 'light' });
const SEARCH_INPUT_MODE = Object.freeze({ JAMOS: 'jamos', SYSTEM: 'system' });
const ACTIVE_LIFECYCLES = new Set([WEB_SEARCH_RAIL_LIFECYCLE.OPENING, WEB_SEARCH_RAIL_LIFECYCLE.READY]);
const MAX_RESULT_CARDS = 7;
// Measured alpha extent across the native GIF animation.
const BADGE_VISIBLE_BOTTOM_RATIO = 144 / 250;
const BADGE_VISIBLE_CENTER_RATIO = 122 / 250;
const ACTIVATOR_ANCHOR_GAP_PX = 8;

const SVG_SEARCH = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.4"></circle><path d="M15.4 15.4 21 21"></path></svg>`;
const SVG_ARCH = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5Q12 23 21 5"/><path d="M3 5v4M21 5v4"/></svg>`;
const SVG_MIC = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v4M8.5 21h7"></path></svg>`;
const SVG_KEYBOARD = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"></rect><path d="M5 9h1M8 9h1M11 9h1M14 9h1M17 9h2M5 12h1M8 12h1M11 12h1M14 12h1M17 12h2M6 16h12"></path></svg>`;
const SVG_BACK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"></path></svg>`;
const SVG_PANEL_PAIR = `<svg viewBox="0 0 28 18" aria-hidden="true"><rect x="2" y="3" width="10" height="12" rx="1.5"></rect><rect x="16" y="3" width="10" height="12" rx="1.5"></rect></svg>`;
const SVG_MOON = `<svg viewBox="0 0 52 52" aria-hidden="true"><path d="M35.7 37.6c-11.3 3.7-22.9-4.6-22.9-16.5 0-7.9 5.1-14.8 12.6-17.1-3.4 4.4-4.4 10.4-2.2 15.7 2.5 6.2 8.3 10.2 14.8 10.5-0.5 2.6-1.3 5-2.3 7.4Z"></path></svg>`;
const SVG_SUN = `<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="9"></circle><path d="M26 3v8M26 41v8M3 26h8M41 26h8M9.7 9.7l5.7 5.7M36.6 36.6l5.7 5.7M42.3 9.7l-5.7 5.7M15.4 36.6l-5.7 5.7"></path></svg>`;

function key(code, label, value = '', units = 1, action = 'append') {
    return Object.freeze({ code, label, value, units, action });
}

const THEME_KEY = key('ThemeToggle', '', '', .85, 'theme');
const LEFT_ROWS = Object.freeze([
    Object.freeze([key('Escape', 'ESC', '', 1.0, 'escape'), THEME_KEY, key('F1', 'F1', '', 1), key('F2', 'F2', '', 1), key('F3', 'F3', '', 1), key('F4', 'F4', '', 1)]),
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

// #region Responsive keyboard profiles
const KEYBOARD_PAGE = Object.freeze({ LETTERS: 'letters', SYMBOLS: 'symbols', NAVIGATION: 'navigation' });
const KEYBOARD_MODIFIER = Object.freeze({ BASE: 'base', SHIFT: 'shift', CAPS: 'caps', CAPS_SHIFT: 'caps-shift' });
const SHIFTED_SYMBOLS = Object.freeze({ '`': '~', '1': '!', '2': '@', '3': '#', '4': '$', '5': '%', '6': '^', '7': '&', '8': '*', '9': '(', '0': ')', '-': '_', '=': '+', '[': '{', ']': '}', '\\': '|', ';': ':', "'": '"', ',': '<', '.': '>', '/': '?' });
const MODIFIER_TRANSITIONS = Object.freeze({
    base: Object.freeze({ shift: 'shift', caps: 'caps', consume: 'base' }),
    shift: Object.freeze({ shift: 'base', caps: 'caps-shift', consume: 'base' }),
    caps: Object.freeze({ shift: 'caps-shift', caps: 'base', consume: 'caps' }),
    'caps-shift': Object.freeze({ shift: 'caps', caps: 'shift', consume: 'caps' }),
});
const PHYSICAL_CODES = new Map([...LEFT_ROWS, ...CENTER_LEFT_ROWS, ...CENTER_RIGHT_ROWS, ...RIGHT_ROWS].flat().map(def => [def.code, def]));
const DESKTOP_ACTIONS = Object.freeze({
    ShiftLeft: 'shift', ShiftRight: 'shift', CapsLock: 'caps', Tab: 'tab',
    Home: 'first', End: 'last', PageUp: 'previous', PageDown: 'next',
});
function compactKey(code, label, units) {
    const source = PHYSICAL_CODES.get(code);
    return key(code, label ?? source?.label ?? code, source?.value ?? '', units ?? source?.units ?? 1, DESKTOP_ACTIONS[code] ?? source?.action ?? 'noop');
}
const pageKey = (page, label) => key('Page-' + page, label, page, 1, 'page');
const symbolKey = (value) => key('Symbol-' + value, value, value, 1, 'append');
const compact = (...codes) => Object.freeze(codes.map(code => Array.isArray(code) ? compactKey(...code) : typeof code === 'string' ? compactKey(code) : code));
const PAGE_ABC = pageKey(KEYBOARD_PAGE.LETTERS, 'ABC');
const PAGE_NUM = pageKey(KEYBOARD_PAGE.SYMBOLS, '123');
const PAGE_NAV = pageKey(KEYBOARD_PAGE.NAVIGATION, 'NAV');
// Compact profiles use a shared, flat four-row geometry. The final row is
// authored once per page so its spacebar and navigation keys stay centered in
// both orientations without duplicating the input controller.
const compactBottomRow = pageToggle => compact(
    'Escape', THEME_KEY, pageToggle, 'ArrowLeft',
    ['Space', 'SPACE', 3], 'ArrowRight', ['Enter', 'ENTER', 3],
);
const COMPACT_ROWS = Object.freeze({
    letters: Object.freeze([
        compact('KeyQ','KeyW','KeyE','KeyR','KeyT','KeyY','KeyU','KeyI','KeyO','KeyP'),
        compact('KeyA','KeyS','KeyD','KeyF','KeyG','KeyH','KeyJ','KeyK','KeyL'),
        compact(['ShiftLeft','⇧',1.5],'KeyZ','KeyX','KeyC','KeyV','KeyB','KeyN','KeyM',['Backspace','⌫',1.5]),
        compactBottomRow(PAGE_NUM),
    ]),
    symbols: Object.freeze([
        compact('Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0'),
        compact('Backquote','Minus','Equal','BracketLeft','BracketRight','Backslash','Semicolon','Quote','Comma','Period'),
        compact('Slash',symbolKey('!'),symbolKey('@'),symbolKey('#'),symbolKey('$'),symbolKey('%'),symbolKey('^'),symbolKey('&'),symbolKey('*'),['Backspace','⌫',1]),
        compactBottomRow(PAGE_ABC),
    ]),
    navigation: Object.freeze([
        compact('Home','End','PageUp','PageDown','Numpad7','Numpad8','Numpad9','Delete'),
        compact('ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Numpad4','Numpad5','Numpad6','NumpadAdd'),
        compact('NumpadDivide','NumpadMultiply','NumpadSubtract','Numpad1','Numpad2','Numpad3','Numpad0','NumpadDecimal'),
        compactBottomRow(PAGE_NUM),
    ]),
});
const WORKSPACE_TRANSITION_LIMIT_MS = 760;
const RESULT_MOTION_MS = 180;
const WORKSPACE_TRANSITION_TARGETS = '[data-search-motion], .jamos-search-scrim, .jamos-search-keyboard, .jamos-search-keyboard-profile, .jamos-search-keyboard-book-leaf, .jamos-search-keyboard-wing, .jamos-search-result-card';
// #endregion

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
        this.sectionEntries = Array.from(options.sectionEntries ?? buildJamOSSearchLandingEntries(this.entries));
        this.landingEntries = this.sectionEntries.filter(entry => entry.landing !== false);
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
        this.onInterfacePeekChange = options.onInterfacePeekChange ?? (() => undefined);
        this.onNavigateBack = options.onNavigateBack ?? (() => false);
        this.interfacePeek = false;
        this.preferredInterfacePeek = true;
        this.controlsExpanded = true;
        this.onSound = options.onSound ?? (() => undefined);
        this.canOpen = options.canOpen ?? (() => true);
        this.activatorAnchor = options.activatorAnchor ?? null;
        this.getActivatorCardFrame = options.getActivatorCardFrame ?? (() => null);
        this.getLayoutViewport = options.getLayoutViewport ?? (() => null);
        this.onWindowGeometryChanged = () => {
            this.keyboardPointerSession?.cancel('viewport-changed');
            if (this.lifecycle.getState() === WEB_SEARCH_RAIL_LIFECYCLE.CLOSED)
                this.syncActivatorAnchor();
            else {
                this.clearRetiringCards();
                this.syncWorkspaceGeometry();
            }
        };
        this.onActivatorAnchorTransition = () => this.syncActivatorAnchor();
        this.lifecycle = new WebSearchCardRailLifecycleMachine();
        this.layoutMode = SEARCH_LAYOUT.RAIL;
        this.curvatureMode = SEARCH_CURVATURE.ORIGINAL;
        this.themeMode = SEARCH_THEME.DARK;
        this.inputMode = SEARCH_INPUT_MODE.JAMOS;
        this.voiceState = VOICE_STATE.IDLE;
        this.visibleEntries = this.landingEntries.slice();
        this.activeResultIndex = 0;
        this.manualSectionRoute = null;
        this.manualBrowseByRoute = new Map();
        this.manualCommittedByRoute = new Map();
        this.wheelGridColumn = 0;
        this.wheelDelta = 0;
        this.keyButtonsByCode = new Map();
        this.keyButtonsByValue = new Map();
        this.voiceError = '';
        this.keyboardPointerGestures = new Map();
        this.keyboardPreferences = jamosKeyboardPreferences;
        this.swipeDecoder = new JamOSSwipeDecoder();
        this.gestureRouter = new JamOSKeyboardGestureRouter();
        this.keyboardClipboard = '';
        this.keyboardSelectionPending = false;
        this.keyboardUndoHistory = [];
        this.keyboardRedoHistory = [];
        this.lastSwipeEdit = null;
        this.keyboardWordComposition = null;
        this.railPointerGestures = new Map();
        this.railClickGesture = null;
        this.keyboardPage = KEYBOARD_PAGE.LETTERS;
        this.keyboardModifier = KEYBOARD_MODIFIER.BASE;
        this.keyboardCaret = 0;
        this.keyboardCandidateIndex = -1;
        this.keyboardHeightRatio = null;
        this.keyboardResizeGesture = null;
        this.keyDefinitions = new Map();
        this.transitionEpoch = 0;
        this.transitionTimer = 0;
        this.resultMotion = new Map();
        this.retiringCards = new Set();
        this.closeReason = 'close';
        this.returnFocus = null;
        this.welcomeTarget = null;
        this.welcomeCaret = 0;
        this.windowEvents = new AbortController();

        this.controller = new JamOSSearchController([...this.sectionEntries, ...this.entries], {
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
        this.activator.dataset.entryPending = 'true';
        document.body.appendChild(this.activator);

        this.root = document.createElement('section');
        this.root.id = 'jamos-web-search-card-rail';
        this.root.className = 'jamos-web-search-card-rail';
        this.root.hidden = true;
        this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.CLOSED;
        this.root.dataset.layout = this.layoutMode;
        this.root.dataset.curvature = this.curvatureMode;
        this.root.dataset.theme = this.themeMode;
        this.root.dataset.inputMode = this.inputMode;
        this.root.dataset.interfacePeek = 'false';
        this.root.dataset.controlsExpanded = 'true';
        this.root.dataset.manualWheel = 'false';
        this.root.setAttribute('data-jamos-dom-only', 'true');
        this.root.setAttribute('role', 'dialog');
        this.root.setAttribute('aria-modal', 'true');
        this.root.setAttribute('aria-label', 'JamOS Search Card Rail');
        this.root.tabIndex = -1;

        // The scrim is independently animated. Never transform the dialog root:
        // it also hosts the global fullscreen control and owns viewport geometry.
        this.scrim = document.createElement('div');
        this.scrim.className = 'jamos-search-scrim';
        this.scrim.setAttribute('aria-hidden', 'true');
        this.root.appendChild(this.scrim);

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
        const inputField = document.createElement('div');
        inputField.className = 'jamos-search-input-field';
        this.clearQueryButton = createButton('jamos-search-input-clear', 'Clear search text', '<span aria-hidden="true">×</span>');
        this.clearQueryButton.hidden = true;
        inputField.append(this.searchInput, this.clearQueryButton);
        searchBar.appendChild(inputField);
        this.micButton = createButton('jamos-search-inline-btn jamos-search-mic', 'Voice search', SVG_MIC);
        this.systemKeyboardButton = createButton('jamos-search-inline-btn jamos-search-system-keyboard', 'Use system keyboard', SVG_KEYBOARD);
        this.closeButton = createButton('jamos-search-inline-btn jamos-search-close', 'Close keyboard', '<span aria-hidden="true">×</span>');
        searchBar.append(this.micButton, this.systemKeyboardButton, this.closeButton);
        const header = document.createElement('div');
        header.className = 'jamos-search-header';
        this.voiceNotice = document.createElement('div');
        this.voiceNotice.className = 'jamos-search-voice-notice';
        this.voiceNotice.hidden = true;
        this.voiceMessage = document.createElement('span');
        this.voiceMessage.setAttribute('role', 'status');
        this.voiceMessage.setAttribute('aria-live', 'polite');
        this.voiceFallback = createButton('jamos-search-voice-fallback', 'Use system keyboard microphone', 'Use keyboard mic');
        this.voiceFallback.hidden = true;
        this.voiceNotice.append(this.voiceMessage, this.voiceFallback);
        this.controlsHandle = createButton('jamos-search-controls-handle', 'Show search controls', '<span aria-hidden="true">⌄</span>');
        this.controlsHandle.setAttribute('aria-controls', 'jamos-search-rail-controls');
        this.controlsHandle.setAttribute('aria-expanded', 'false');
        this.controlsHandle.hidden = true;
        header.append(searchBar, this.voiceNotice, this.controlsHandle);
        this.searchHeader = header;
        shell.appendChild(header);

        const railControls = document.createElement('div');
        railControls.className = 'jamos-search-rail-controls';
        railControls.id = 'jamos-search-rail-controls';
        this.railControls = railControls;
        this.previousButton = createButton('jamos-search-small-control', 'Previous search result', SVG_PANEL_PAIR);
        this.layoutButton = createButton('jamos-search-layout-control', 'Switch to grid search results', '<span>Switch to Grid</span>');
        this.nextButton = createButton('jamos-search-small-control', 'Next search result', SVG_PANEL_PAIR);
        const resultControls = document.createElement('div');
        resultControls.className = 'jamos-search-result-controls';
        this.archButton = createButton('jamos-search-small-control jamos-search-arch-control', 'Arch Mode', SVG_ARCH + '<span>Arch Mode</span>');
        this.archButton.setAttribute('aria-pressed', 'false');
        this.archButton.title = 'Toggle inverted depth arch for search results';
        this.peekButton = createButton('jamos-search-peek-control', 'Show live JamOS interface', '<span aria-hidden="true">⌄</span>');
        this.peekButton.setAttribute('aria-pressed', 'false');
        resultControls.append(this.previousButton, this.layoutButton, this.nextButton, this.archButton, this.peekButton);
        railControls.appendChild(resultControls);
        shell.appendChild(railControls);

        this.railViewport = document.createElement('div');
        this.railViewport.className = 'jamos-search-rail-viewport';
        this.railDeck = document.createElement('div');
        this.railDeck.className = 'jamos-search-rail-deck';
        this.searchStatus = document.createElement('div');
        this.searchStatus.className = 'jamos-search-status';
        this.searchStatus.innerHTML = `<span class="jamos-search-status-glyph">${SVG_SEARCH}</span><span class="jamos-search-status-text"></span>`;
        this.resultRetirement = document.createElement('div');
        this.resultRetirement.className = 'jamos-search-result-retirement';
        this.resultRetirement.setAttribute('aria-hidden', 'true');
        this.resultRetirement.inert = true;
        this.railViewport.append(this.railDeck, this.searchStatus, this.resultRetirement);
        shell.appendChild(this.railViewport);

        this.backButton = createButton('jamos-search-back-control', 'Close Search Card Rail', SVG_BACK);
        railControls.prepend(this.backButton);

        this.themeControl = document.createElement('div');
        this.themeControl.className = 'jamos-search-theme-control';
        this.moonButton = createButton('jamos-search-theme-btn jamos-search-moon', 'Dark mode', SVG_MOON);
        const divider = document.createElement('span');
        divider.className = 'jamos-search-theme-divider';
        this.sunButton = createButton('jamos-search-theme-btn jamos-search-sun', 'Light mode', SVG_SUN);
        this.themeControl.append(this.moonButton, divider, this.sunButton);
        railControls.appendChild(this.themeControl);

        this.keyboard = document.createElement('div');
        this.keyboard.className = 'jamos-search-keyboard';
        this.keyboard.dataset.jamosInteractionSurface = 'keyboard';
        this.searchInput.dataset.jamosInteractionSurface = 'keyboard';
        this.keyboard.setAttribute('aria-label', 'JamOS segmented search keyboard');
        // Full and compact viewports share the same authored four-row geometry;
        // only the responsive sizing policy changes. The former segmented PC
        // layout remains represented by the shared physical definitions above,
        // while the visible surface stays deterministic across orientations.
        this.fullKeyboards = new Map(Object.entries(COMPACT_ROWS).map(([page, rows]) => [page, this.buildCompactKeyboardProfile('full', rows, page)]));
        this.fullKeyboard = this.fullKeyboards.get(KEYBOARD_PAGE.LETTERS);
        this.compactKeyboards = new Map(Object.entries(COMPACT_ROWS).map(([page, rows]) => [page, this.buildCompactKeyboardProfile('compact', rows, page)]));
        this.keyboard.append(...this.fullKeyboards.values(), ...this.compactKeyboards.values());
        this.keyboardLiquidVisuals = new JamOSKeyboardLiquidVisuals(this.keyboard, this.keyboardPreferences.getSnapshot());
        this.unsubscribeKeyboardPreferences = this.keyboardPreferences.subscribe(snapshot => {
            this.keyboardPointerSession?.cancel('preferences-changed');
            this.keyboardLiquidVisuals.configure(snapshot);
            this.root.dataset.keyboardSwipe = String(snapshot.swipeEnabled);
            if (!snapshot.visibleSuggestions) this.clearKeyboardCandidates();
        });
        this.keyboardCandidates = document.createElement('div');
        this.keyboardCandidates.className = 'jamos-keyboard-candidate-bar';
        this.keyboardCandidates.setAttribute('role', 'listbox');
        this.keyboardCandidates.setAttribute('aria-label', 'Keyboard suggestions');
        this.keyboardCandidates.hidden = true;
        this.keyboard.appendChild(this.keyboardCandidates);
        this.root.dataset.keyboardProfile = 'full';
        this.root.dataset.keyboardPage = this.keyboardPage;
        this.syncModifierVisuals();
        this.keyboardDock = document.createElement('div');
        this.keyboardDock.className = 'jamos-search-keyboard-dock';
        this.keyboardResizeHandle = createButton(
            'jamos-keyboard-resize-handle',
            'Adjust keyboard height',
            '<span class="jamos-keyboard-resize-track" aria-hidden="true"></span>'
            + '<span class="jamos-keyboard-resize-chevron" aria-hidden="true">⌃</span>',
        );
        this.keyboardResizeHandle.setAttribute('role', 'slider');
        this.keyboardResizeHandle.setAttribute('aria-orientation', 'vertical');
        this.keyboardResizeHandle.setAttribute('aria-valuemin', '0');
        this.keyboardResizeHandle.setAttribute('aria-valuemax', '100');
        this.keyboardResizeHandle.setAttribute('aria-valuenow', '0');
        this.keyboardResizeHandle.tabIndex = 0;
        this.keyboardDock.append(this.keyboardResizeHandle, this.keyboard);
        shell.appendChild(this.keyboardDock);
        this.welcomeSystemKey = createButton('jamos-welcome-system-key', 'Use system keyboard', SVG_KEYBOARD + '<span>System keyboard</span>');
        this.welcomeSystemKey.hidden = true;
        shell.appendChild(this.welcomeSystemKey);

        // Motion roles affect presentation only, never control size or layout.
        [
            [searchBar.querySelector('.jamos-search-prefix'), 'prefix'],
            [inputField, 'field'], [this.micButton, 'mic'],
            [this.systemKeyboardButton, 'system'], [this.closeButton, 'clear'],
            [this.backButton, 'back'], [this.previousButton, 'previous'],
            [this.layoutButton, 'layout'], [this.nextButton, 'next'], [this.peekButton, 'peek'],
            [this.archButton, 'arch'], [this.moonButton, 'moon'],
            [this.sunButton, 'sun'], [this.voiceNotice, 'notice'],
            [this.searchStatus, 'status'], [this.welcomeSystemKey, 'welcome-system'],
        ].forEach(([node, role]) => { node.dataset.searchMotion = role; });
        document.body.appendChild(this.root);
        this.setupVoiceRecognition();
    }

    buildKeyboardProfile(profile, groups, page = '') {
        const node = document.createElement('div');
        node.className = 'jamos-search-keyboard-profile';
        node.dataset.profile = profile;
        node.dataset.page = page;
        node.append(this.buildBookLeaf('left', groups[1], groups[0]), this.buildBookLeaf('right', groups[2], groups[3]));
        return node;
    }

    buildCompactKeyboardProfile(profile, rows, page = '') {
        const node = document.createElement('div');
        node.className = 'jamos-search-keyboard-profile';
        node.dataset.profile = profile;
        node.dataset.page = page;
        const layout = document.createElement('div');
        layout.className = 'jamos-search-keyboard-compact-layout';
        rows.forEach((row, index) => {
            const keyRow = this.buildKeyRow(row, 'compact');
            keyRow.dataset.rowIndex = String(index);
            // The second letter/punctuation row is one key shorter. One
            // half-track on either side preserves the authored standard key
            // width instead of stretching those keys to fill the row.
            keyRow.dataset.centered = row.length === 9 && row[0]?.code === 'KeyA' ? 'true' : 'false';
            layout.appendChild(keyRow);
        });
        node.appendChild(layout);
        return node;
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

    buildKeyRow(keys, layout = 'book') {
        const row = document.createElement('div');
        row.className = 'jamos-search-key-row';
        row.dataset.keyboardLayout = layout;
        for (const def of keys) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'jamos-search-key';
            const glyph = document.createElement('span');
            glyph.className = 'jamos-search-key-glyph';
            glyph.textContent = def.label;
            if (def.code === 'ThemeToggle') glyph.innerHTML = this.themeMode === SEARCH_THEME.DARK ? SVG_MOON : SVG_SUN;
            button.appendChild(glyph);
            button.dataset.code = def.code;
            button.dataset.action = DESKTOP_ACTIONS[def.code] ?? (/^F[0-9]+$/.test(def.code) ? 'noop' : def.action);
            button.dataset.value = def.value;
            button.style.setProperty('--key-units', String(def.units));
            if (layout === 'compact')
                button.style.setProperty('--key-span', String(Math.max(1, Math.round(Number(def.units) * 2))));
            button.setAttribute('aria-label', def.code === 'Backspace' ? 'Backspace' : def.label);
            button.dataset.baseLabel = def.label;
            button.disabled = button.dataset.action === 'noop';
            if (def.code === 'ThemeToggle') button.setAttribute('aria-label', this.themeMode === SEARCH_THEME.DARK ? 'Switch to light mode' : 'Switch to dark mode');
            this.keyDefinitions.set(button, def);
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
        this.backButton.addEventListener('click', () => this.backFromManualSection());
        this.closeButton.addEventListener('click', () => this.close('close-control'));
        this.clearQueryButton.addEventListener('click', () => {
            this.dispatchManualInput({ type: JAMOS_SEARCH_INPUT_EVENT.CLEAR, source: { kind: 'clear-control' } });
        });
        this.controlsHandle.addEventListener('click', () => this.setControlsExpanded(!this.controlsExpanded));
        this.previousButton.addEventListener('click', () => this.moveResultSelection(-1));
        this.nextButton.addEventListener('click', () => this.moveResultSelection(1));
        this.layoutButton.addEventListener('click', () => this.toggleLayout());
        this.peekButton.addEventListener('click', () => this.setInterfacePeek(!this.interfacePeek));
        this.archButton.addEventListener('click', () => this.toggleCurvature());
        this.moonButton.addEventListener('click', () => this.setTheme(SEARCH_THEME.DARK));
        this.sunButton.addEventListener('click', () => this.setTheme(SEARCH_THEME.LIGHT));
        this.systemKeyboardButton.addEventListener('click', () => this.toggleInputMode());
        this.welcomeSystemKey.addEventListener('click', () => this.toggleInputMode());
        this.micButton.addEventListener('click', () => this.toggleVoice());
        this.keyboardResizeHandle.addEventListener('pointerdown', event => this.beginKeyboardResize(event));
        this.keyboardResizeHandle.addEventListener('keydown', event => this.handleKeyboardResizeKey(event));
        window.addEventListener('pointermove', event => this.moveKeyboardResize(event), { passive: false, signal: this.windowEvents.signal });
        window.addEventListener('pointerup', event => this.finishKeyboardResize(event), { signal: this.windowEvents.signal });
        window.addEventListener('pointercancel', event => this.finishKeyboardResize(event), { signal: this.windowEvents.signal });
        this.voiceFallback.addEventListener('click', () => {
            this.voice.cancel();
            this.inputMode = SEARCH_INPUT_MODE.SYSTEM;
            this.syncInputMode();
            this.voiceMessage.textContent = 'Tap the microphone on your device keyboard, if available.';
            this.voiceNotice.hidden = false;
        });
        // A real navigation or backgrounding during capture releases the mic.
        window.addEventListener('pagehide', () => this.voice.cancel(), { signal: this.windowEvents.signal });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && [VOICE_STATE.LISTENING, VOICE_STATE.PROCESSING].includes(this.voice.state))
                this.voice.cancel();
        }, { signal: this.windowEvents.signal });
        this.searchInput.addEventListener('input', () => {
            if (this.inputMode !== SEARCH_INPUT_MODE.SYSTEM)
                return;
            this.keyboardCaret = Number.isFinite(this.searchInput.selectionStart)
                ? this.searchInput.selectionStart : this.searchInput.value.length;
            if (this.searchInput?.dataset) this.searchInput.dataset.keyboardCaret = String(this.keyboardCaret);
            this.dispatchManualInput({ type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value: this.searchInput.value, source: { kind: 'system-keyboard' } });
        });
        this.searchInput.addEventListener('search', () => this.dispatchManualInput({ type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value: this.searchInput.value, source: { kind: 'system-search' } }));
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

        // #region JamOS keyboard pointer arbitration: tap, word, editing
        this.keyboardPointerSession = new JamOSKeyboardPointerSession(this.keyboard, {
            sessions: this.keyboardPointerGestures,
            router: this.gestureRouter,
            available: () => this.isOpen() && this.inputMode === SEARCH_INPUT_MODE.JAMOS,
            begin: (event, keyEl) => {
                const session = this.gestureRouter.begin(event, keyEl, this.keyboardPreferences.getSnapshot(), {
                    welcomeCaretAvailable: !!this.welcomeTarget,
                });
                session.textSnapshot = this.getKeyboardTextSnapshot();
                return session;
            },
            contact: (session, event) => {
                session.keyEl.classList.add('is-pressed');
                this.keyboardLiquidVisuals.beginContact();
                this.keyboardLiquidVisuals.contact(session.keyEl, event.clientX, event.clientY);
            },
            move: (session, event) => {
                switch (session.status) { case 'contact': break; default: session.keyEl.classList.remove('is-pressed'); }
                // Early visual feedback uses the same samples; classification and
                // recognition remain authoritative even with the trail hidden.
                switch (session.preferences.swipeEnabled && /^Key[A-Z]$/.test(session.code) &&
                    (session.status === 'contact' || session.status === 'word')) {
                    case true: {
                        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.jamos-search-key');
                        switch (!!target && this.keyboard.contains(target)) {
                            case true: this.keyboardLiquidVisuals.contact(target, event.clientX, event.clientY); break;
                        }
                        this.keyboardLiquidVisuals.trail(session.points);
                        break;
                    }
                }
            },
            end: session => {
                session.keyEl.classList.remove('is-pressed');
                this.keyboardLiquidVisuals.clearTrail();
                this.keyboardLiquidVisuals.resetContact();
            },
            finish: (outcome, session, event) => this.finishKeyboardInteraction(outcome, session, event),
        });
        // #endregion

        this.keyboard.addEventListener('click', (event) => {
            if (event.detail !== 0 || !this.isOpen() || this.inputMode !== SEARCH_INPUT_MODE.JAMOS)
                return;
            const keyEl = event.target?.closest?.('.jamos-search-key');
            if (keyEl && !keyEl.disabled)
                this.activateVirtualKey(keyEl.dataset.action, keyEl.dataset.value, keyEl.dataset.code);
        });
        this.root.addEventListener('click', (event) => {
            if (this.lifecycle.getState() === WEB_SEARCH_RAIL_LIFECYCLE.CLOSING) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, { capture: true });

        // A local retirement must not linger at obsolete scroll coordinates.
        this.railViewport.addEventListener('scroll', () => this.clearRetiringCards(), { passive: true });
        this.railViewport.addEventListener('wheel', event => {
            if (!this.isManualWheel()) return;
            event.preventDefault();
            const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this.railViewport.clientHeight : 1);
            this.wheelDelta = Math.max(-240, Math.min(240, this.wheelDelta + pixels));
            const steps = Math.trunc(this.wheelDelta / 48);
            this.wheelDelta -= steps * 48;
            if (steps) this.rollManualWheel(steps);
        }, { passive: false });
        // #region Result activation: native click is the only activation authority.
        // Pointer events only qualify taps vs. scroll gestures; the same click
        // path handles touch, mouse, keyboard and assistive activation.
        this.railViewport.addEventListener('pointerdown', (event) => {
            const card = this.resolveResultCardEvent(event);
            if ((!card && !this.isManualWheel()) || !this.isOpen() || event.button !== 0)
                return;
            this.railClickGesture = null;
            this.railPointerGestures.set(event.pointerId, Object.freeze({
                status: 'tracking',
                card,
                startX: event.clientX,
                startY: event.clientY,
                steps: 0,
            }));
        });
        this.railViewport.addEventListener('pointermove', (event) => {
            const gesture = this.railPointerGestures.get(event.pointerId);
            if (!gesture) return;
            const dx = event.clientX - gesture.startX;
            const dy = event.clientY - gesture.startY;
            if (Math.hypot(dx, dy) <= 14 && gesture.status === 'tracking') return;
            if (!this.isManualWheel() || gesture.status === 'horizontal' || Math.abs(dx) > Math.abs(dy) * 1.3) {
                this.railPointerGestures.set(event.pointerId, Object.freeze({ ...gesture, status: 'horizontal' }));
                return;
            }
            event.preventDefault();
            const steps = Math.trunc(Math.abs(dy) / 48) * (dy < 0 ? 1 : -1);
            const advance = steps - gesture.steps;
            if (advance) this.rollManualWheel(advance);
            this.railPointerGestures.set(event.pointerId, Object.freeze({ ...gesture, steps, status: 'cancelled' }));
        });
        this.railViewport.addEventListener('pointerup', (event) => {
            const gesture = this.railPointerGestures.get(event.pointerId);
            this.railPointerGestures.delete(event.pointerId);
            if (!gesture)
                return;
            const dy = event.clientY - gesture.startY;
            const dx = event.clientX - gesture.startX;
            if (this.isManualWheel() && gesture.status === 'cancelled' && Math.abs(dy) > 14 && Math.abs(dy) >= Math.abs(dx)) {
                const finalSteps = Math.max(1, Math.round(Math.abs(dy) / 48)) * (dy < 0 ? 1 : -1);
                const advance = finalSteps - gesture.steps;
                if (advance) this.rollManualWheel(advance);
            }
            const card = this.resolveProjectedResultCard(event.clientX, event.clientY);
            const qualified = gesture.status === 'tracking' && card === gesture.card
                && Math.hypot(dx, dy) <= 14;
            this.railClickGesture = Object.freeze({ card: gesture.card, status: qualified ? 'qualified' : 'cancelled' });
        });
        this.railViewport.addEventListener('pointercancel', (event) => {
            const gesture = this.railPointerGestures.get(event.pointerId);
            this.railPointerGestures.delete(event.pointerId);
            if (gesture)
                this.railClickGesture = Object.freeze({ card: gesture.card, status: 'cancelled' });
        });
        this.railDeck.addEventListener('focusin', (event) => {
            const card = event.target?.closest?.('.jamos-search-result-card');
            if (!card?.matches(':focus-visible'))
                return;
            this.highlightResultCard(card);
        });
        this.railViewport.addEventListener('click', (event) => {
            const card = this.resolveResultCardEvent(event);
            const gesture = this.railClickGesture;
            this.railClickGesture = null;
            if (!card || !this.isOpen())
                return;
            if (event.detail !== 0 && gesture && (gesture.status !== 'qualified' || card !== gesture.card))
                return;
            this.activateResultCard(card);
        });
        // #endregion

        window.addEventListener('keydown', (event) => this.handlePhysicalKeyDown(event), { capture: true, signal: this.windowEvents.signal });
        window.addEventListener('keyup', (event) => this.handlePhysicalKeyUp(event), { capture: true, signal: this.windowEvents.signal });
        window.addEventListener('resize', this.onWindowGeometryChanged, { passive: true, signal: this.windowEvents.signal });
        window.addEventListener('orientationchange', this.onWindowGeometryChanged, { passive: true, signal: this.windowEvents.signal });
        window.visualViewport?.addEventListener('resize', this.onWindowGeometryChanged, { passive: true, signal: this.windowEvents.signal });
        window.visualViewport?.addEventListener('scroll', this.onWindowGeometryChanged, { passive: true, signal: this.windowEvents.signal });
        this.activatorAnchor?.addEventListener?.('load', this.onWindowGeometryChanged);
        this.activatorAnchor?.addEventListener?.('transitionrun', this.onActivatorAnchorTransition);
        this.activatorAnchor?.addEventListener?.('transitionend', this.onActivatorAnchorTransition);
        this.activatorAnchor?.addEventListener?.('transitioncancel', this.onActivatorAnchorTransition);
        this.syncActivatorAnchor();
        // Only actual layout changes recalculate column centers. Transforms do
        // not affect ResizeObserver geometry and cannot create a feedback loop.
        this.archObserver = typeof ResizeObserver === 'function'
            ? new ResizeObserver(() => this.syncDepthArch()) : null;
        this.archObserver?.observe(this.railViewport);
        this.archObserver?.observe(this.railDeck);
    }

    // #region Responsive keyboard geometry and semantic navigation
    resolveKeyboardHeightBounds() {
        const height = Math.max(1, Number.parseFloat(this.root.style.getPropertyValue('--search-vh')) || window.visualViewport?.height || window.innerHeight);
        const portrait = this.root.dataset.orientation === 'portrait';
        const minRatio = portrait ? .24 : .22;
        const maxRatio = portrait ? .35 : .36;
        const minimum = Math.max(portrait ? 132 : 102, Math.round(height * minRatio));
        const maximum = Math.max(minimum, Math.round(height * maxRatio));
        return Object.freeze({ height, minRatio, maxRatio, minimum, maximum });
    }

    syncKeyboardResizeGeometry() {
        const bounds = this.resolveKeyboardHeightBounds();
        const authoredDefault = .28;
        const ratio = Math.min(bounds.maxRatio, Math.max(bounds.minRatio, this.keyboardHeightRatio ?? authoredDefault));
        this.keyboardHeightRatio = ratio;
        const height = Math.round(Math.min(bounds.maximum, Math.max(bounds.minimum, bounds.height * ratio)));
        this.root.style.setProperty('--jamos-keyboard-height', `${height}px`);
        this.root.style.setProperty('--jamos-keyboard-height-ratio', ratio.toFixed(4));
        const percent = Math.round(((height - bounds.minimum) / Math.max(1, bounds.maximum - bounds.minimum)) * 100);
        this.keyboardResizeHandle?.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, percent))));
        this.root.dataset.keyboardResizeState = ratio >= (bounds.minRatio + bounds.maxRatio) * .5 ? 'expanded' : 'compact';
        this.keyboardResizeHandle?.querySelector('.jamos-keyboard-resize-chevron')?.replaceChildren(
            document.createTextNode(this.root.dataset.keyboardResizeState === 'expanded' ? '⌄' : '⌃'),
        );
        if (this.keyboardResizeHandle)
            this.keyboardResizeHandle.hidden = this.inputMode === SEARCH_INPUT_MODE.SYSTEM;
    }

    setKeyboardHeightRatio(ratio, reason = 'keyboard-height') {
        const bounds = this.resolveKeyboardHeightBounds();
        const next = Math.min(bounds.maxRatio, Math.max(bounds.minRatio, Number(ratio) || bounds.minRatio));
        this.keyboardHeightRatio = next;
        const height = Math.round(Math.min(bounds.maximum, Math.max(bounds.minimum, bounds.height * next)));
        this.root.style.setProperty('--jamos-keyboard-height', `${height}px`);
        this.root.style.setProperty('--jamos-keyboard-height-ratio', next.toFixed(4));
        const percent = Math.round(((height - bounds.minimum) / Math.max(1, bounds.maximum - bounds.minimum)) * 100);
        this.keyboardResizeHandle?.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, percent))));
        this.root.dataset.keyboardResizeState = next >= (bounds.minRatio + bounds.maxRatio) * .5 ? 'expanded' : 'compact';
        this.keyboardResizeHandle?.querySelector('.jamos-keyboard-resize-chevron')?.replaceChildren(
            document.createTextNode(this.root.dataset.keyboardResizeState === 'expanded' ? '⌄' : '⌃'),
        );
        this.fitWelcomeInputAboveKeyboard();
        this.syncPeekChrome(false);
        this.root.dataset.keyboardResizeReason = String(reason);
    }

    beginKeyboardResize(event) {
        if (this.keyboardResizeHandle.hidden || (event.pointerType !== 'touch' && event.button !== 0))
            return;
        event.preventDefault();
        this.keyboardResizeGesture = {
            pointerId: event.pointerId,
            startY: event.clientY,
            startHeight: this.keyboard.getBoundingClientRect().height,
        };
        this.root.dataset.keyboardResize = 'active';
        try { this.keyboardResizeHandle.setPointerCapture(event.pointerId); } catch { }
    }

    moveKeyboardResize(event) {
        const gesture = this.keyboardResizeGesture;
        if (!gesture || gesture.pointerId !== event.pointerId)
            return;
        event.preventDefault();
        const bounds = this.resolveKeyboardHeightBounds();
        const height = Math.min(bounds.maximum, Math.max(bounds.minimum, gesture.startHeight - (event.clientY - gesture.startY)));
        this.setKeyboardHeightRatio(height / bounds.height, 'keyboard-height-drag');
    }

    finishKeyboardResize(event) {
        const gesture = this.keyboardResizeGesture;
        if (!gesture || gesture.pointerId !== event.pointerId)
            return;
        this.keyboardResizeGesture = null;
        try { this.keyboardResizeHandle.releasePointerCapture(event.pointerId); } catch { }
        const bounds = this.resolveKeyboardHeightBounds();
        const stops = this.root.dataset.orientation === 'portrait' ? [.24, .28, .32, .35] : [.28, .32, .37, .42];
        const current = this.keyboardHeightRatio ?? .3;
        const nearest = stops.reduce((best, stop) => Math.abs(stop - current) < Math.abs(best - current) ? stop : best, stops[0]);
        this.root.dataset.keyboardResize = 'settling';
        this.setKeyboardHeightRatio(Math.min(bounds.maxRatio, Math.max(bounds.minRatio, nearest)), 'keyboard-height-snap');
        this.root.dataset.keyboardResize = 'idle';
    }

    handleKeyboardResizeKey(event) {
        if (this.keyboardResizeHandle.hidden)
            return;
        const bounds = this.resolveKeyboardHeightBounds();
        const current = this.keyboardHeightRatio ?? .3;
        const step = .02;
        const next = { ArrowUp: current + step, ArrowDown: current - step, Home: bounds.minRatio, End: bounds.maxRatio }[event.key];
        if (next === undefined)
            return;
        event.preventDefault();
        this.setKeyboardHeightRatio(next, 'keyboard-height-keyboard');
    }

    syncKeyboardNavigationGlyphs() {
        const vertical = this.layoutMode === SEARCH_LAYOUT.GRID;
        this.root.dataset.keyboardNavigationAxis = vertical ? 'vertical' : 'horizontal';
        const glyphs = vertical ? ['↑', '↓'] : ['←', '→'];
        const labels = vertical ? ['Previous result (up)', 'Next result (down)'] : ['Move caret left or previous result', 'Move caret right or next result'];
        ['ArrowLeft', 'ArrowRight'].forEach((code, index) => {
            (this.keyButtonsByCode.get(code) ?? []).forEach(button => {
                if (button.closest('.jamos-search-keyboard-profile[data-profile]') == null)
                    return;
                const glyph = button.querySelector('.jamos-search-key-glyph');
                if (glyph) glyph.textContent = glyphs[index];
                button.dataset.navigationLabel = glyphs[index];
                button.setAttribute('aria-label', labels[index]);
            });
        });
    }
    // #endregion

    // Resolve the visible viewport only on mount, native keyboard changes or
    // viewport/orientation events. No frame loop or independent animation clock.
    syncWorkspaceGeometry() {
        const visual = window.visualViewport;
        const width = Math.max(1, visual?.width || window.innerWidth);
        const height = Math.max(1, visual?.height || window.innerHeight);
        this.root.style.setProperty('--search-vw', width + 'px');
        this.root.style.setProperty('--search-vh', height + 'px');
        this.root.style.setProperty('--search-left', (visual?.offsetLeft || 0) + 'px');
        this.root.style.setProperty('--search-top', (visual?.offsetTop || 0) + 'px');
        const geometry = this.getLayoutViewport();
        this.root.dataset.orientation = geometry?.policy === "handheld-landscape"
            && geometry.allowPortrait && geometry.orientation === "portrait" ? "portrait" : "landscape";
        this.root.dataset.manualWheel = String(this.isManualWheel());
        this.root.dataset.keyboardProfile = width < 900 || height < 480 ? 'compact' : 'full';
        this.root.dataset.short = height < 340 ? 'true' : 'false';
        this.syncKeyboardPage();
        this.syncKeyboardNavigationGlyphs();
        this.syncKeyboardResizeGeometry();
        if (!this.welcomeTarget) this.syncDepthArch();
        else this.fitWelcomeInputAboveKeyboard();
        this.syncPeekChrome();
        this.updateResultSelectionVisuals();
        this.syncWheelShift();
    }

    syncKeyboardPage() {
        this.root.dataset.keyboardPage = this.keyboardPage;
        const compact = this.root.dataset.keyboardProfile === 'compact';
        this.fullKeyboards?.forEach((node, page) => {
            node.hidden = compact || page !== this.keyboardPage;
        });
        this.compactKeyboards.forEach((node, page) => {
            node.hidden = !compact || page !== this.keyboardPage;
        });
    }

    // #region Search launcher entrance
    requestActivatorEntryAnimation() {
        if (!this.activator)
            return;
        if (globalThis.document?.body?.classList?.contains?.('booting')) {
            this.activator.dataset.entryPending = 'true';
            return;
        }
        this.activator.classList?.remove?.('is-entry-animating');
        void this.activator.offsetWidth;
        this.activator.classList?.add?.('is-entry-animating');
        this.activator.dataset.entryPending = 'false';
    }

    syncActivatorEntry(anchor) {
        if (!this.activator)
            return;
        const previousAnchor = this.activator.dataset.anchor || '';
        const pending = this.activator.dataset.entryPending !== 'false';
        this.activator.dataset.anchor = anchor;
        if (pending || (previousAnchor && previousAnchor !== anchor))
            this.requestActivatorEntryAnimation();
    }
    // #endregion

    syncActivatorAnchor() {
        if (!this.activator || !this.activatorAnchor)
            return Object.freeze({ accepted: false, reason: 'missing-activator-anchor' });
        const geometry = this.getLayoutViewport();
        const viewportWidth = geometry?.width ?? window.innerWidth;
        const viewportHeight = geometry?.height ?? window.innerHeight;
        const cardFrame = this.getActivatorCardFrame();
        switch (cardFrame != null) {
            case true: {
                const size = this.activator.offsetWidth || 38;
                const inset = Math.max(8, cardFrame.w * .025);
                const control = cardFrame.control;
                const controlLeft = control?.width > 0 ? control.left : cardFrame.x + cardFrame.w - inset - 44;
                const centerX = Math.max(size / 2 + 6, Math.min(viewportWidth - size / 2 - 6,
                    controlLeft - 8 - size / 2));
                const top = Math.max(6, Math.min(viewportHeight - size - 6, cardFrame.y - size - 8));
                this.activator.style.left = `${centerX}px`;
                this.activator.style.top = `${top}px`;
                this.syncActivatorEntry('card');
                return { accepted: true, centerX, top };
            }
        }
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
                centerX = viewportWidth * percentage / 100 + inlineOffset;
        }
        else if (inlineLeft.endsWith('px')) {
            const px = Number.parseFloat(inlineLeft);
            if (Number.isFinite(px))
                centerX = px + inlineOffset;
        }
        const visibleBottom = top + width * BADGE_VISIBLE_BOTTOM_RATIO;
        const aboutLandscape = document.documentElement.dataset.jamosAboutWebLayout === 'active'
            && viewportWidth > viewportHeight;
        const compactLandscape = aboutLandscape || (viewportWidth > viewportHeight && viewportHeight <= 480 && window.matchMedia('(pointer: coarse)').matches);
        const size = this.activator.offsetWidth || 38;
        // Compact landscape has room beside the badge. Keep the search
        // target out of the vertical card-title and navigation stack.
        const desiredX = compactLandscape ? centerX + width * 0.5 + size * 0.5 + 6 : centerX;
        const desiredTop = compactLandscape ? top + width * BADGE_VISIBLE_CENTER_RATIO - size * 0.5 : visibleBottom + ACTIVATOR_ANCHOR_GAP_PX;
        const maxTop = Math.max(6, viewportHeight - (this.activator.offsetHeight || 40) - 6);
        const targetX = Math.max(size * 0.5 + 6, Math.min(viewportWidth - size * 0.5 - 6, desiredX));
        const targetTop = Math.max(6, Math.min(maxTop, desiredTop));
        this.activator.style.left = `${Math.round(targetX)}px`;
        this.activator.style.top = `${Math.round(targetTop)}px`;
        this.syncActivatorEntry('badge');
        return Object.freeze({ accepted: true, centerX: targetX, top: targetTop });
    }

    // #region Voice search — browser-owned permission and recognition
    setupVoiceRecognition() {
        this.voice = new JamOSVoiceSearchSession({
            onState: snapshot => this.setVoiceState(snapshot),
            onTranscript: transcript => {
                if (this.isOpen())
                    this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value: transcript, source: { kind: 'voice' } });
            },
        });
        this.voice.setState(VOICE_STATE.IDLE);
    }

    toggleVoice() {
        if (!this.isOpen())
            return;
        this.voice.toggle();
    }

    setVoiceState({ state, message, error, active, fallback }) {
        this.voiceState = state;
        this.voiceError = error;
        // Keep the last painted notice through exit; the microphone is still
        // cancelled synchronously by the existing lifecycle.
        if (this.lifecycle.getState() === WEB_SEARCH_RAIL_LIFECYCLE.CLOSING)
            return;
        this.micButton.dataset.voiceState = state;
        this.micButton.setAttribute('aria-pressed', String(active));
        const label = state === VOICE_STATE.LISTENING ? 'Stop voice search'
            : active ? 'Cancel voice search' : 'Voice search';
        this.micButton.setAttribute('aria-label', label);
        this.micButton.title = message || 'Voice search (uses your browser’s speech service)';
        this.voiceMessage.textContent = message;
        this.voiceNotice.hidden = !message;
        this.voiceFallback.hidden = !fallback;
        this.voiceNotice.dataset.voiceState = state;
    }

    // #region Welcome name-entry context — no search transaction or route effects
    openForName(target) {
        if (!(target instanceof HTMLInputElement) || !target.isConnected || target.disabled
            || this.lifecycle.getState() !== WEB_SEARCH_RAIL_LIFECYCLE.CLOSED)
            return Object.freeze({ accepted: false, reason: 'name-input-not-eligible' });
        this.welcomeTarget = target;
        this.welcomeCaret = target.value.length;
        this.root.dataset.context = 'welcome';
        this.root.setAttribute('aria-label', 'JamOS name-entry keyboard');
        this.root.setAttribute('aria-modal', 'false');
        this.welcomeSystemKey.hidden = false;
        const result = this.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.OPEN);
        this.applyLifecycleEffects(result.effects, 'welcome-name');
        return result;
    }

    closeWelcomeKeyboard(reason = 'welcome-keyboard-close') {
        if (this.welcomeTarget) return this.close(reason);
    }

    editWelcomeName(event) {
        const target = this.welcomeTarget;
        if (!target?.isConnected) return;
        const limit = target.maxLength >= 0 ? target.maxLength : 20;
        const old = target.value;
        const caret = Math.min(old.length, this.welcomeCaret);
        const after = old.slice(caret);
        const before = old.slice(0, caret);
        const actions = {
            [JAMOS_SEARCH_INPUT_EVENT.APPEND]: () => before + String(event.value ?? '') + after,
            [JAMOS_SEARCH_INPUT_EVENT.BACKSPACE]: () => Array.from(before).slice(0, -1).join('') + after,
            [JAMOS_SEARCH_INPUT_EVENT.CLEAR]: () => '',
            [JAMOS_SEARCH_INPUT_EVENT.REPLACE]: () => String(event.value ?? ''),
        };
        const next = actions[event.type]?.();
        if (next === undefined || next.length > limit) return;
        target.value = next;
        this.welcomeCaret = Math.max(0, Math.min(next.length, next.length - after.length));
        try { target.setSelectionRange(this.welcomeCaret, this.welcomeCaret); } catch { }
        target.dispatchEvent(new Event('input', { bubbles: true }));
    }

    fitWelcomeInputAboveKeyboard() {
        const controls = this.welcomeTarget?.closest('.boot-controls-wrap');
        if (!controls || this.root.hidden) return;
        controls.dataset.welcomeKeyboardFit = this.root.dataset.orientation === 'landscape' ? 'input' : 'controls';
        switch (controls.dataset.welcomeKeyboardFit) {
            case 'input': {
                const field = this.welcomeTarget.closest('.boot-input-wrapper');
                const viewportBottom = (window.visualViewport?.offsetTop || 0) + (window.visualViewport?.height || window.innerHeight);
                const panelHeight = (this.inputMode === SEARCH_INPUT_MODE.JAMOS ? (this.keyboardDock?.offsetHeight ?? this.keyboard.offsetHeight) : 0)
                    + this.welcomeSystemKey.offsetHeight + 14;
                // Use the field's untransformed layout bottom. Repeated geometry
                // events during the CSS transition must resolve the same target.
                const fieldBottom = controls.getBoundingClientRect().top + field.offsetTop + field.offsetHeight;
                const shift = Math.min(0, viewportBottom - panelHeight - fieldBottom - 6);
                controls.style.setProperty('--welcome-input-shift', Math.round(shift) + 'px');
                return;
            }
        }
        const bounds = controls.getBoundingClientRect();
        const previous = Number.parseFloat(controls.style.getPropertyValue('--welcome-input-shift')) || 0;
        const viewportBottom = (window.visualViewport?.offsetTop || 0) + (window.visualViewport?.height || window.innerHeight);
        const panelHeight = (this.inputMode === SEARCH_INPUT_MODE.JAMOS ? (this.keyboardDock?.offsetHeight ?? this.keyboard.offsetHeight) : 0)
            + this.welcomeSystemKey.offsetHeight + 14;
        const availableBottom = viewportBottom - panelHeight;
        const shift = Math.min(0, availableBottom - (bounds.bottom - previous) - 6);
        controls.style.setProperty('--welcome-input-shift', Math.round(shift) + 'px');
    }

    moveWelcomeCaret(direction) {
        this.welcomeCaret = Math.max(0, Math.min(this.welcomeTarget.value.length, this.welcomeCaret + direction));
        try { this.welcomeTarget.setSelectionRange(this.welcomeCaret, this.welcomeCaret); } catch { }
    }

    moveKeyboardCaret(direction) {
        const value = this.controller.getQuery();
        this.keyboardCaret = Math.max(0, Math.min(value.length, this.keyboardCaret + direction));
        if (this.searchInput?.dataset) this.searchInput.dataset.keyboardCaret = String(this.keyboardCaret);
        if (this.inputMode === SEARCH_INPUT_MODE.SYSTEM && document.activeElement === this.searchInput) {
            try { this.searchInput.setSelectionRange(this.keyboardCaret, this.keyboardCaret); } catch { }
        }
    }

    releaseWelcomeContext() {
        const target = this.welcomeTarget;
        if (!target) return;
        target.readOnly = true;
        target.inputMode = 'none';
        target.blur();
        target.closest('.boot-controls-wrap')?.style.removeProperty('--welcome-input-shift');
        this.welcomeTarget = null;
        this.keyboardWordComposition = null;
        delete this.root.dataset.context;
        this.root.setAttribute('aria-label', 'JamOS Search Card Rail');
        this.root.setAttribute('aria-modal', 'true');
        this.welcomeSystemKey.hidden = true;
        document.body.classList.remove('jamos-welcome-keyboard-active', 'jamos-welcome-system-input');
    }
    // #endregion

    dispatchManualInput(event) {
        const mutationTypes = new Set([
            JAMOS_SEARCH_INPUT_EVENT.APPEND, JAMOS_SEARCH_INPUT_EVENT.BACKSPACE,
            JAMOS_SEARCH_INPUT_EVENT.CLEAR, JAMOS_SEARCH_INPUT_EVENT.REPLACE,
        ]);
        const origin = String(event?.source?.kind ?? '');
        if (origin !== 'jamos-swipe' && origin !== 'jamos-keyboard')
            this.keyboardWordComposition = null;
        if (mutationTypes.has(event?.type) && ['jamos-keyboard','jamos-swipe','jamos-shortcut','physical-keyboard'].includes(origin)) {
            const previous = this.getKeyboardTextSnapshot();
            this.keyboardUndoHistory.push(previous);
            if (this.keyboardUndoHistory.length > 64) this.keyboardUndoHistory.shift();
            this.keyboardRedoHistory.length = 0;
        }
        if (this.keyboardSelectionPending && (event.type === JAMOS_SEARCH_INPUT_EVENT.APPEND || event.type === JAMOS_SEARCH_INPUT_EVENT.BACKSPACE)) {
            this.keyboardSelectionPending = false;
            event = event.type === JAMOS_SEARCH_INPUT_EVENT.APPEND
                ? { ...event, type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value: String(event.value ?? '') }
                : { ...event, type: JAMOS_SEARCH_INPUT_EVENT.CLEAR };
        }
        if (this.welcomeTarget) return this.editWelcomeName(event);
        // JamOS mode owns its own caret. Convert semantic edits into one
        // authoritative replacement so left/right arrows remain useful even
        // though the browser input is intentionally read-only.
        if (this.inputMode === SEARCH_INPUT_MODE.JAMOS &&
            [JAMOS_SEARCH_INPUT_EVENT.APPEND, JAMOS_SEARCH_INPUT_EVENT.BACKSPACE,
                JAMOS_SEARCH_INPUT_EVENT.CLEAR, JAMOS_SEARCH_INPUT_EVENT.REPLACE].includes(event.type)) {
            const current = this.controller.getQuery();
            const caret = Math.max(0, Math.min(current.length, this.keyboardCaret));
            const next = event.type === JAMOS_SEARCH_INPUT_EVENT.APPEND
                ? current.slice(0, caret) + String(event.value ?? '') + current.slice(caret)
                : event.type === JAMOS_SEARCH_INPUT_EVENT.BACKSPACE
                    ? current.slice(0, Math.max(0, caret - 1)) + current.slice(caret)
                    : event.type === JAMOS_SEARCH_INPUT_EVENT.CLEAR
                        ? '' : String(event.value ?? '');
            const nextCaret = event.type === JAMOS_SEARCH_INPUT_EVENT.APPEND
                ? caret + String(event.value ?? '').length
                : event.type === JAMOS_SEARCH_INPUT_EVENT.BACKSPACE
                    ? Math.max(0, caret - 1)
                    : event.type === JAMOS_SEARCH_INPUT_EVENT.CLEAR
                        ? 0 : Number.isFinite(event.caret) ? Number(event.caret) : next.length;
            this.keyboardCaret = Math.max(0, Math.min(next.length, nextCaret));
            if (this.searchInput?.dataset) this.searchInput.dataset.keyboardCaret = String(this.keyboardCaret);
            return this.controller.dispatch({ ...event, type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value: next });
        }
        // Explicit typing/clearing supersedes pending recognition. Late speech
        // callbacks must not overwrite a manual correction or cleared query.
        this.voice.cancel();
        this.voiceNotice.hidden = true;
        return this.controller.dispatch(event);
    }
    // #endregion

    open(reason = 'open') {
        if (this.welcomeTarget || !this.canOpen())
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
                this.returnFocus = document.activeElement;
                this.root.hidden = false;
                this.root.inert = false;
                if (!this.welcomeTarget) window.dispatchEvent(new CustomEvent('jamos:search-workspace-ownership', { detail: { root: this.root } }));
                this.keyboardPage = KEYBOARD_PAGE.LETTERS;
                this.keyboardModifier = KEYBOARD_MODIFIER.BASE;
                this.syncModifierVisuals();
                this.syncWorkspaceGeometry();
                this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.OPENING;
                this.setControlsExpanded(true);
                document.body.classList.add(this.welcomeTarget ? 'jamos-welcome-keyboard-active' : 'jamos-search-card-rail-active');
                this.voice.cancel();
                this.voiceNotice.hidden = true;
                if (!this.welcomeTarget) {
                    this.manualSectionRoute = null;
                    this.manualBrowseByRoute.clear();
                    this.manualCommittedByRoute.clear();
                    this.wheelDelta = 0;
                    this.controller.reset({ kind: 'search-open' });
                    this.keyboardCaret = 0;
                    if (this.searchInput?.dataset) this.searchInput.dataset.keyboardCaret = '0';
                }
                this.inputMode = SEARCH_INPUT_MODE.JAMOS;
                this.syncInputMode();
                if (!this.welcomeTarget) this.onPresentationAcquire(reason);
                if (!this.welcomeTarget) this.setInterfacePeek(this.preferredInterfacePeek);
                void this.root.offsetWidth;
            },
            [WEB_SEARCH_RAIL_EFFECT.ACTIVATE]: () => {
                this.root.inert = false;
                const reversing = this.root.classList.contains('is-closing');
                this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.OPENING;
                if (reversing && !this.welcomeTarget) {
                    this.setInterfacePeek(this.preferredInterfacePeek);
                    this.voiceNotice.hidden = true;
                    this.voice.setState(VOICE_STATE.IDLE);
                    this.renderResolution({ resolution: this.controller.getResolution() });
                }
                this.root.classList.remove('is-closing');
                if (!this.welcomeTarget) window.dispatchEvent(new CustomEvent('jamos:search-workspace-ownership', { detail: { root: this.root } }));
                this.root.classList.add('is-deployed');
                this.armLifecycleCompletion(WEB_SEARCH_RAIL_LIFECYCLE.OPENING);
            },
            [WEB_SEARCH_RAIL_EFFECT.BEGIN_CLOSE]: () => {
                this.closeReason = reason;
                this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.CLOSING;
                this.cancelResultMotion();
                this.root.classList.add('is-closing');
                this.root.classList.remove('is-deployed');
                this.clearPressedKeys();
                if (!this.welcomeTarget) this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.CANCEL });
                this.voice.cancel();
                this.searchInput.blur();
                if (this.welcomeTarget) { this.welcomeTarget.readOnly = true; this.welcomeTarget.inputMode = 'none'; this.welcomeTarget.blur(); }
                else window.dispatchEvent(new CustomEvent('jamos:search-workspace-ownership', { detail: { root: null } }));
                this.root.inert = true;
                // Keep base presentation suppressed until every owned exit settles.
                this.armLifecycleCompletion(WEB_SEARCH_RAIL_LIFECYCLE.CLOSING);
            },
            [WEB_SEARCH_RAIL_EFFECT.UNMOUNT]: () => {
                this.cancelLifecycleCompletion();
                this.cancelResultMotion();
                this.root.hidden = true;
                this.root.dataset.lifecycle = WEB_SEARCH_RAIL_LIFECYCLE.CLOSED;
                this.setInterfacePeek(false);
                try { if (!this.welcomeTarget) this.onPresentationReleaseStart(this.closeReason); }
                catch (error) { console.warn("[JamOS Search] presentation release", error); }
                this.root.inert = false;
                this.root.classList.remove('is-closing', 'is-deployed');
                document.body.classList.remove('jamos-search-card-rail-active', 'jamos-search-interface-peek');
                this.searchInput.blur();
                try { if (!this.welcomeTarget) this.onPresentationReleased(this.closeReason); }
                catch (error) { console.warn("[JamOS Search] input release", error); }
                const focus = this.returnFocus?.isConnected ? this.returnFocus : this.activator;
                this.releaseWelcomeContext();
                focus?.focus?.({ preventScroll: true });
                this.returnFocus = null;
            },
        });
        for (const effect of effects)
            handlers[effect]?.();
    }

    // #region Finite workspace motion completion
    // CSS interpolates all existing hinges and new chrome. One epoch-scoped
    // barrier owns only lifecycle transitions, excluding card pose/query motion,
    // fullscreen and unrelated global animations. The deadline is a safety net,
    // not a second animation clock. Reversed transitions settle their own epoch.
    cancelLifecycleCompletion() {
        this.transitionEpoch += 1;
        if (this.transitionTimer)
            window.clearTimeout(this.transitionTimer);
        this.transitionTimer = 0;
    }

    armLifecycleCompletion(state) {
        this.cancelLifecycleCompletion();
        const epoch = this.transitionEpoch;
        const finish = () => {
            if (epoch !== this.transitionEpoch || this.lifecycle.getState() !== state)
                return;
            const complete = state === WEB_SEARCH_RAIL_LIFECYCLE.OPENING
                ? () => this.finishOpenTransition()
                : () => this.finishCloseTransition();
            complete();
        };
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            finish();
            return;
        }
        this.transitionTimer = window.setTimeout(finish, WORKSPACE_TRANSITION_LIMIT_MS);
        // Force style resolution once after each lifecycle action, not per frame.
        void this.root.offsetWidth;
        if (typeof this.root.getAnimations !== 'function')
            return;
        let active;
        try { active = this.root.getAnimations({ subtree: true }); }
        catch { return; }
        const motion = active.filter(animation => {
            const target = animation.effect?.target;
            const property = animation.transitionProperty;
            if (!target?.matches?.(WORKSPACE_TRANSITION_TARGETS) || this.resultRetirement.contains(target))
                return false;
            // The authored rail/arch transform is a distinct geometry channel.
            if (target.classList.contains('jamos-search-result-card'))
                return property === 'opacity' || property === 'translate';
            return property === 'opacity' || property === 'transform';
        });
        Promise.allSettled(motion.map(animation => animation.finished)).then(finish);
    }
    // #endregion

    finishOpenTransition() {
        this.cancelLifecycleCompletion();
        const result = this.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.OPEN_COMPLETE);
        this.root.dataset.lifecycle = result.state;
    }

    finishCloseTransition() {
        this.cancelLifecycleCompletion();
        const result = this.lifecycle.dispatch(WEB_SEARCH_RAIL_EVENT.CLOSE_COMPLETE);
        this.applyLifecycleEffects(result.effects, this.closeReason);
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
        (this.keyButtonsByCode.get('ThemeToggle') ?? []).forEach(button => {
            const glyph = button.querySelector('.jamos-search-key-glyph');
            if (glyph) glyph.innerHTML = this.themeMode === SEARCH_THEME.DARK ? SVG_MOON : SVG_SUN;
            button.setAttribute('aria-label', this.themeMode === SEARCH_THEME.DARK ? 'Switch to light mode' : 'Switch to dark mode');
        });
        this.onSound('theme');
    }

    isInterfacePeekActive() { return this.interfacePeek; }

    setControlsExpanded(expanded) {
        this.controlsExpanded = expanded === true;
        this.root.dataset.controlsExpanded = String(this.controlsExpanded);
        this.controlsHandle.setAttribute('aria-expanded', String(this.controlsExpanded));
        this.controlsHandle.setAttribute('aria-label', this.controlsExpanded ? 'Hide search controls' : 'Show search controls');
        this.controlsHandle.querySelector('span').textContent = this.controlsExpanded ? '⌃' : '⌄';
        this.syncPeekChrome();
    }

    syncPeekChrome(notify = true) {
        const surface = document.body.style;
        const properties = [
            '--jamos-search-peek-pill-top',
            '--jamos-search-peek-audio-top',
            '--jamos-search-peek-playlist-min-top',
            '--jamos-search-peek-title-min-top',
            '--jamos-search-peek-badge-top',
            '--jamos-search-peek-keyboard-top',
        ];
        if (!this.interfacePeek) {
            properties.forEach(property => surface.removeProperty(property));
            this.peekChromeSignature = '';
            return;
        }

        const headerBottom = this.searchHeader.getBoundingClientRect().bottom;
        const controlsHeight = this.controlsExpanded ? this.railControls.scrollHeight + 8 : 0;
        const pillTop = Math.ceil(headerBottom + controlsHeight + 12);
        const utilityHeight = Math.max(
            document.getElementById('a11y-btn')?.offsetHeight ?? 0,
            document.getElementById('ops-btn')?.offsetHeight ?? 0
        );
        const audioTop = pillTop + utilityHeight + 10;
        const player = document.getElementById('media-player-root');
        const expanded = player?.dataset.mpState === 'expanded';
        const audioControl = player?.querySelector(expanded ? '.mp-full-controls' : '.mp-mini-controls');
        const audioHeight = Math.max(18, audioControl?.offsetHeight ?? 0);
        const playlistTop = Math.ceil(audioTop + audioHeight + (expanded ? 4 : 2));
        const playlist = document.getElementById('playlist-ui-root');
        const handleHeight = playlist?.querySelector('.pl-handle')?.offsetHeight ?? 18;
        const list = playlist?.querySelector('.pl-list-container');
        const requestedListHeight = playlist?.classList.contains('expanded')
            ? Number.parseFloat(list?.style.height) || list?.offsetHeight || 0 : 0;
        const keyboardTop = Math.ceil((this.keyboardDock ?? this.keyboard).getBoundingClientRect().top);
        const availableListHeight = Math.max(0, keyboardTop - playlistTop - handleHeight - 64);
        const titleTop = Math.ceil(playlistTop + handleHeight
            + Math.min(requestedListHeight, availableListHeight) + 10);
        const title = document.querySelector('.title');
        const badge = document.getElementById('badge-gif');
        // The GIF has transparent padding: the first visible pixels begin at 40%.
        const badgeWidth = Number.parseFloat(badge?.style.width) || badge?.offsetWidth || 0;
        const authoredBadgeTop = Number.parseFloat(badge?.style.top) || 0;
        const badgeTop = Math.ceil(Math.max(authoredBadgeTop,
            titleTop + (title?.offsetHeight ?? 24) + 10 - badgeWidth * .4));
        const values = [pillTop, audioTop, playlistTop, titleTop, badgeTop, keyboardTop];
        values.forEach((value, index) => surface.setProperty(properties[index], `${value}px`));
        const signature = values.join('|');
        const changed = signature !== this.peekChromeSignature;
        this.peekChromeSignature = signature;
        if (changed && notify)
            window.dispatchEvent(new Event('jamos:search-peek-chrome-change'));
    }

    setInterfacePeek(active) {
        const state = this.lifecycle.getState();
        const next = active === true && !this.welcomeTarget
            && [WEB_SEARCH_RAIL_LIFECYCLE.OPENING, WEB_SEARCH_RAIL_LIFECYCLE.READY].includes(state);
        if ([WEB_SEARCH_RAIL_LIFECYCLE.OPENING, WEB_SEARCH_RAIL_LIFECYCLE.READY].includes(state))
            this.preferredInterfacePeek = next;
        if (next === this.interfacePeek) return;
        this.interfacePeek = next;
        this.root.dataset.interfacePeek = String(next);
        this.root.dataset.manualWheel = String(this.isManualWheel());
        this.controlsHandle.hidden = !next;
        this.setControlsExpanded(!next);
        this.root.setAttribute('aria-modal', String(!next));
        document.body.classList.toggle('jamos-search-interface-peek', next);
        this.peekButton.setAttribute('aria-pressed', String(next));
        this.peekButton.setAttribute('aria-label', next ? 'Show search results' : 'Show live JamOS interface');
        this.peekButton.title = next ? 'Show search results' : 'Show live JamOS interface';
        this.onInterfacePeekChange(next);
        this.updateResultSelectionVisuals();
        this.syncWheelShift();
        this.syncPeekChrome();
    }

    toggleLayout() {
        this.layoutMode = this.layoutMode === SEARCH_LAYOUT.RAIL ? SEARCH_LAYOUT.GRID : SEARCH_LAYOUT.RAIL;
        this.root.dataset.layout = this.layoutMode;
        if (this.isManualWheel() && this.layoutMode === SEARCH_LAYOUT.GRID)
            this.wheelGridColumn = this.activeResultIndex % 2;
        const label = this.layoutMode === SEARCH_LAYOUT.RAIL ? 'Switch to Grid' : 'Switch to Rail';
        this.layoutButton.querySelector('span').textContent = label;
        this.layoutButton.setAttribute('aria-label', `${label} search results`);
        this.syncKeyboardNavigationGlyphs();
        this.syncDepthArch();
        this.updateResultSelectionVisuals();
        this.revealSelectedResult();
        this.onSound('layout');
    }

    // #region Search-only curvature
    toggleCurvature() {
        this.curvatureMode = this.curvatureMode === SEARCH_CURVATURE.ARCH
            ? SEARCH_CURVATURE.ORIGINAL : SEARCH_CURVATURE.ARCH;
        this.syncDepthArch();
        this.root.dataset.curvature = this.curvatureMode;
        if (this.isManualWheel() && this.layoutMode === SEARCH_LAYOUT.GRID)
            this.updateResultSelectionVisuals();
        this.archButton.setAttribute('aria-pressed', String(this.curvatureMode === SEARCH_CURVATURE.ARCH));
        this.onSound('layout');
    }

    syncDepthArch() {
        if (this.curvatureMode !== SEARCH_CURVATURE.ARCH || this.root.hidden)
            return;
        const cards = Array.from(this.railDeck.querySelectorAll('.jamos-search-result-card'));
        // offsetLeft/offsetWidth ignore CSS transforms; never derive the new
        // pose from the old projected pose. In grid, columns share the same X.
        const portrait = this.root.dataset.orientation === "portrait";
        const centers = cards.map(card => portrait ? card.offsetTop + card.offsetHeight * .5 : card.offsetLeft + card.offsetWidth * .5);
        const maxCardWidth = cards.reduce((width, card) => Math.max(width, card.offsetWidth), 0);
        const poses = resolveSearchDepthArch(centers, portrait ? this.railViewport.clientHeight : this.railViewport.clientWidth, this.root.dataset.keyboardProfile === 'compact', maxCardWidth);
        cards.forEach((card, index) => {
            card.style.setProperty('--arch-z', `${poses[index].z.toFixed(2)}px`);
            card.style.setProperty('--arch-yaw', `${poses[index].yawDeg.toFixed(2)}deg`);
        });
    }
    // #endregion

    toggleInputMode() {
        this.voice.cancel();
        this.voiceNotice.hidden = true;
        this.inputMode = this.inputMode === SEARCH_INPUT_MODE.JAMOS ? SEARCH_INPUT_MODE.SYSTEM : SEARCH_INPUT_MODE.JAMOS;
        this.syncInputMode();
        this.onSound('input-mode');
    }

    syncInputMode() {
        this.root.dataset.inputMode = this.inputMode;
        this.clearPressedKeys();
        const system = this.inputMode === SEARCH_INPUT_MODE.SYSTEM;
        if (this.welcomeTarget) {
            const target = this.welcomeTarget;
            this.welcomeSystemKey.setAttribute('aria-pressed', String(system));
            this.welcomeSystemKey.setAttribute('aria-label', system ? 'Use JamOS keyboard' : 'Use system keyboard');
            this.welcomeSystemKey.querySelector('span').textContent = system ? 'JamOS keyboard' : 'System keyboard';
            document.body.classList.toggle('jamos-welcome-system-input', system);
            if (!system && !target.readOnly) this.welcomeCaret = target.selectionStart ?? target.value.length;
            target.readOnly = !system;
            target.inputMode = system ? 'text' : 'none';
            if (system) {
                target.focus({ preventScroll: true });
                try { target.setSelectionRange(this.welcomeCaret, this.welcomeCaret); } catch { }
            } else {
                target.blur();
                this.root.focus({ preventScroll: true });
            }
            this.syncWorkspaceGeometry();
            return;
        }
        this.searchInput.readOnly = !system;
        this.searchInput.inputMode = system ? 'search' : 'none';
        this.searchInput.setAttribute('inputmode', system ? 'search' : 'none');
        this.searchInput.tabIndex = system ? 0 : -1;
        this.searchInput.setAttribute('aria-readonly', system ? 'false' : 'true');
        this.systemKeyboardButton.setAttribute('aria-pressed', system ? 'true' : 'false');
        this.systemKeyboardButton.setAttribute('aria-label', system ? 'Use JamOS keyboard' : 'Use system keyboard');
        if (system) {
            this.keyboardCaret = this.controller.getQuery().length;
            this.searchInput.focus({ preventScroll: true });
            try { this.searchInput.setSelectionRange(this.searchInput.value.length, this.searchInput.value.length); } catch { }
        }
        else {
            this.keyboardCaret = Math.max(0, Math.min(this.controller.getQuery().length,
                Number.isFinite(this.searchInput.selectionStart) ? this.searchInput.selectionStart : this.controller.getQuery().length));
            if (this.searchInput?.dataset) this.searchInput.dataset.keyboardCaret = String(this.keyboardCaret);
            this.searchInput.blur();
            this.root.focus?.({ preventScroll: true });
        }
        this.syncWorkspaceGeometry();
    }

    renderResolution(result) {
        // Cancellation still clears the transaction, but the outgoing UI is a
        // stable snapshot until the shared exit lifecycle unmounts it.
        if (this.lifecycle?.getState() === WEB_SEARCH_RAIL_LIFECYCLE.CLOSING)
            return;
        const resolution = result?.resolution ?? this.controller.getResolution();
        this.searchInput.value = this.controller.getQuery();
        if (!this.welcomeTarget) {
            this.keyboardCaret = Math.max(0, Math.min(this.controller.getQuery().length, this.keyboardCaret));
            if (this.searchInput?.dataset) this.searchInput.dataset.keyboardCaret = String(this.keyboardCaret);
        }
        this.clearQueryButton.hidden = !this.searchInput.value || !!this.welcomeTarget;
        const status = resolution?.status ?? JAMOS_SEARCH_STATUS.EMPTY;
        if (this.root.dataset.searchStatus === JAMOS_SEARCH_STATUS.EMPTY && status !== JAMOS_SEARCH_STATUS.EMPTY)
            this.manualBrowseByRoute?.set(this.manualSectionRoute ?? 'home', this.activeResultIndex);
        const renderers = Object.freeze({
            [JAMOS_SEARCH_STATUS.EMPTY]: () => {
                this.visibleEntries = this.manualSectionRoute
                    ? Array.from(this.entriesByRoute.get(this.manualSectionRoute) ?? [])
                    : this.landingEntries.slice();
                this.activeResultIndex = Math.min(Math.max(0, this.visibleEntries.length - 1),
                    this.manualBrowseByRoute?.get(this.manualSectionRoute ?? 'home') ?? 0);
                this.setStatus('', false);
            },
            [JAMOS_SEARCH_STATUS.AMBIGUOUS]: () => {
                const matches = Array.from(resolution.matches ?? []);
                // Section cards are additive. Keep the existing content-result
                // budget and order even when a section shares a title prefix.
                const sections = matches.filter(entry => entry.kind === JAMOS_SEARCH_ENTRY_KIND.SECTION);
                const cards = matches.filter(entry => entry.kind !== JAMOS_SEARCH_ENTRY_KIND.SECTION);
                this.visibleEntries = [...sections, ...cards.slice(0, MAX_RESULT_CARDS)];
                this.activeResultIndex = 0;
                this.setStatus(`${resolution.matches?.length ?? 0} matches`, false);
            },
            [JAMOS_SEARCH_STATUS.UNIQUE]: () => {
                const routeEntries = this.entriesByRoute.get(resolution.entry?.route) ?? [resolution.entry].filter(Boolean);
                // A unique section must remain a real miniature in its own
                // result list; individual cards retain their contextual rail.
                const section = resolution.entry?.kind === JAMOS_SEARCH_ENTRY_KIND.SECTION;
                const context = section ? [resolution.entry, ...routeEntries.filter(entry => entry.id !== resolution.entry.id)] : routeEntries;
                const focus = Math.max(0, context.findIndex((entry) => entry.id === resolution.entry?.id));
                this.visibleEntries = resolveCenteredWindow(context, focus, MAX_RESULT_CARDS);
                this.activeResultIndex = Math.max(0, this.visibleEntries.findIndex((entry) => entry.id === resolution.entry?.id));
                this.setStatus('', false);
            },
            [JAMOS_SEARCH_STATUS.NO_MATCH]: () => {
                this.visibleEntries = [];
                this.activeResultIndex = 0;
                this.setStatus('No matching JamOS card or section', true);
            },
        });
        renderers[status]?.();
        this.root.dataset.searchStatus = status;
        this.root.dataset.manualWheel = String(this.isManualWheel?.() === true);
        this.renderVisibleEntries();
    }

    setStatus(text, visible) {
        this.searchStatus.classList.toggle('is-visible', !!visible);
        const textEl = this.searchStatus.querySelector('.jamos-search-status-text');
        if (textEl)
            textEl.textContent = text;
    }

    // #region Keyed result presentation and bounded local transitions
    resultMotionEnabled() {
        return this.lifecycle.getState() === WEB_SEARCH_RAIL_LIFECYCLE.READY
            && !this.welcomeTarget && typeof Element.prototype.animate === 'function'
            && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    cancelCardMotion(card) {
        const motion = this.resultMotion.get(card);
        this.resultMotion.delete(card);
        motion?.cancel();
    }

    clearRetiringCards() {
        this.retiringCards.forEach(card => {
            this.cancelCardMotion(card);
            card.remove();
        });
        this.retiringCards.clear();
    }

    cancelResultMotion() {
        this.clearRetiringCards();
        this.resultMotion.forEach(motion => motion.cancel());
        this.resultMotion.clear();
    }

    trackCardMotion(card, frames, options, retire = false) {
        this.cancelCardMotion(card);
        let motion;
        try { motion = card.animate(frames, options); }
        catch {
            if (retire) {
                this.retiringCards.delete(card);
                card.remove();
            }
            return;
        }
        this.resultMotion.set(card, motion);
        const settle = () => {
            if (this.resultMotion.get(card) !== motion)
                return;
            this.resultMotion.delete(card);
            if (retire) {
                this.retiringCards.delete(card);
                card.remove();
            }
        };
        void motion.finished.then(settle, settle);
    }

    retireResultCards(cards, animate) {
        if (!cards.length) return;
        this.clearRetiringCards();
        if (!animate) {
            cards.forEach(card => { this.cancelCardMotion(card); card.remove(); });
            return;
        }
        const viewport = this.railViewport.getBoundingClientRect();
        const offsetX = this.railViewport.scrollLeft;
        const offsetY = this.railViewport.scrollTop;
        // Read all projected boxes before detaching any live layout item. Retired
        // nodes are inert, separate from the real rail/grid, and never hit tested.
        const snapshots = cards.map(card => ({
            card, rect: card.getBoundingClientRect(),
            opacity: Number(getComputedStyle(card).opacity),
        }));
        snapshots.forEach(({card, rect, opacity}) => {
            this.cancelCardMotion(card);
            const visible = rect.right > viewport.left && rect.left < viewport.right
                && rect.bottom > viewport.top && rect.top < viewport.bottom;
            if (!visible || opacity <= 0.01) {
                card.remove();
                return;
            }
            card.inert = true;
            card.tabIndex = -1;
            card.setAttribute('aria-hidden', 'true');
            card.style.left = (rect.left - viewport.left + offsetX) + 'px';
            card.style.top = (rect.top - viewport.top + offsetY) + 'px';
            card.style.width = rect.width + 'px';
            card.style.height = rect.height + 'px';
            this.resultRetirement.appendChild(card);
            this.retiringCards.add(card);
            this.trackCardMotion(card,
                [{ opacity, transform: 'scale(1)' }, { opacity: 0, transform: 'translateZ(-28px) scale(.94)' }],
                { duration: RESULT_MOTION_MS, easing: 'ease-in', fill: 'both' }, true);
        });
    }

    createResultCard(entry) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'jamos-search-result-card';
        card.dataset.entryId = entry.id;
        card.dataset.entryKind = entry.kind ?? JAMOS_SEARCH_ENTRY_KIND.CARD;
        card.setAttribute('aria-label', Array.from(new Set([entry.title, entry.sectionTitle || entry.route])).join(', '));
        const labels = [entry.sectionTitle || entry.route, entry.title, entry.subTitle || entry.description || '']
            .map(value => String(value ?? '').trim());
        const title = labels[1];
        const section = labels[0].toLowerCase() === title.toLowerCase() ? '' : labels[0];
        const sub = labels[2].toLowerCase() === title.toLowerCase() || labels[2].toLowerCase() === section.toLowerCase() ? '' : labels[2];
        card.innerHTML = `
            ${section ? '<span class="jamos-search-card-section">' + this.escape(section) + '</span>' : ''}
            <span class="jamos-search-card-title">${this.escape(title)}</span>
            ${sub ? '<span class="jamos-search-card-sub">' + this.escape(sub) + '</span>' : ''}
        `;
        return card;
    }

    renderVisibleEntries() {
        const animate = this.resultMotionEnabled();
        const existing = new Map(Array.from(this.railDeck.children, card => [card.dataset.entryId, card]));
        const desired = new Set(this.visibleEntries.map(entry => entry.id));
        this.retireResultCards(Array.from(existing.values()).filter(card => !desired.has(card.dataset.entryId)), animate);
        const count = this.visibleEntries.length;
        const inserted = [];
        this.visibleEntries.forEach((entry, index) => {
            const previous = existing.get(entry.id);
            const card = previous ?? this.createResultCard(entry);
            if (!previous) inserted.push(card);
            card.dataset.resultIndex = String(index);
            const pose = resolveWebSearchCardRailPose(index, count, { maxVisible: Math.max(count, MAX_RESULT_CARDS) });
            card.style.setProperty('--rail-z', `${pose.z.toFixed(2)}px`);
            card.style.setProperty('--rail-y', `${pose.y.toFixed(2)}px`);
            card.style.setProperty('--rail-yaw', `${pose.yawDeg.toFixed(2)}deg`);
            card.style.setProperty('--rail-roll', `${pose.rollDeg.toFixed(2)}deg`);
            card.style.setProperty('--rail-scale', pose.scale.toFixed(4));
            card.style.setProperty('--card-enter-delay', Math.min(index * 10, 60) + 'ms');
            card.style.setProperty('--card-exit-delay', Math.min((count - 1 - index) * 8, 56) + 'ms');
            const atIndex = this.railDeck.children[index];
            if (card !== atIndex)
                this.railDeck.insertBefore(card, atIndex ?? null);
        });
        this.syncDepthArch();
        this.updateResultSelectionVisuals();
        this.revealSelectedResult();
        if (animate) inserted.forEach((card, index) => {
            this.trackCardMotion(card,
                [{ opacity: 0, translate: '0 0 -28px' }, { opacity: 1, translate: '0 0 0px' }],
                { duration: RESULT_MOTION_MS, delay: Math.min(index * 12, 60), easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
        });
    }
    // #endregion

    // #region Portrait manual wheel
    isManualWheel() {
        return this.root?.dataset?.orientation === 'portrait'
            && this.root?.dataset?.interfacePeek === 'false'
            && !this.welcomeTarget && !this.controller?.getQuery?.();
    }

    backFromManualSection() {
        if (this.manualSectionRoute && !this.controller.getQuery()) {
            this.manualSectionRoute = null;
            this.renderResolution({ resolution: this.controller.getResolution() });
            this.onSound('navigate');
            return;
        }
        if (this.interfacePeek && !this.controller.getQuery() && this.onNavigateBack()) {
            this.onSound('navigate');
            return;
        }
        this.close('back-control');
    }

    rollManualWheel(steps) {
        if (!this.isManualWheel() || !steps || !this.visibleEntries.length) return;
        if (this.layoutMode !== SEARCH_LAYOUT.GRID) {
            this.moveResultSelection(steps, false);
            return;
        }
        const rows = Math.ceil(this.visibleEntries.length / 2);
        const row = Math.floor(this.activeResultIndex / 2);
        const requested = row + steps;
        const targetRow = this.manualSectionRoute
            ? Math.max(0, Math.min(rows - 1, requested))
            : (requested % rows + rows) % rows;
        const index = Math.min(this.visibleEntries.length - 1, targetRow * 2 + this.wheelGridColumn);
        this.moveResultSelection(index - this.activeResultIndex, false);
    }

    syncWheelShift() {
        // The portrait wheel has a fixed viewport frame. Rows orbit its center;
        // translating the entire deck would turn long sections into a tall wall.
        this.railDeck?.style?.removeProperty?.('--portrait-wheel-shift');
    }
    // #endregion

    // #region Result selection
    resolveProjectedResultCard(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y))
            return null;
        const viewport = this.railViewport.getBoundingClientRect();
        if (x < viewport.left || x > viewport.right || y < viewport.top || y > viewport.bottom)
            return null;
        // CSS preserve-3d can report the transparent z=0 deck from
        // elementFromPoint even when painted miniatures behind it occupy the
        // pointer. Use the browser's ordered hit stack, not unprojected boxes.
        const hits = document.elementsFromPoint(x, y);
        return hits.map(node => node.closest?.('.jamos-search-result-card'))
            .find(card => card && this.railDeck.contains(card)) ?? null;
    }

    resolveResultCardEvent(event) {
        const direct = event.target?.closest?.('.jamos-search-result-card');
        if (direct && this.railDeck.contains(direct))
            return direct;
        // Native keyboard/AT clicks carry no meaningful screen coordinates.
        if (event.type === 'click' && event.detail === 0)
            return null;
        return this.resolveProjectedResultCard(event.clientX, event.clientY);
    }

    highlightResultCard(card) {
        const index = Number(card?.dataset?.resultIndex);
        const entry = Number.isInteger(index) ? this.visibleEntries[index] : null;
        // Reject stale DOM buttons from a replaced query result list.
        if (!entry || card.dataset.entryId !== entry.id)
            return null;
        this.activeResultIndex = index;
        if (this.isManualWheel()) {
            this.manualBrowseByRoute.set(this.manualSectionRoute ?? 'home', index);
            if (this.layoutMode === SEARCH_LAYOUT.GRID) this.wheelGridColumn = index % 2;
        }
        this.updateResultSelectionVisuals();
        this.syncWheelShift();
        return entry;
    }

    activateResultCard(card) {
        if (!this.isOpen())
            return null;
        const entry = this.highlightResultCard(card);
        if (!entry)
            return null;
        this.voice.cancel();
        this.onSound('navigate');
        const result = this.controller.selectEntry(entry);
        if (this.isManualWheel() && result?.accepted) {
            const parent = this.manualSectionRoute ?? 'home';
            this.manualCommittedByRoute.set(parent, entry.id);
            this.manualBrowseByRoute.set(parent, this.activeResultIndex);
            const children = entry.kind === JAMOS_SEARCH_ENTRY_KIND.SECTION
                ? this.entriesByRoute.get(entry.route) ?? [] : [];
            if (children.length) {
                this.manualSectionRoute = entry.route;
                this.manualBrowseByRoute.set(entry.route, 0);
                this.manualCommittedByRoute.set(entry.route,
                    children.find(child => child.cardIndex === entry.cardIndex)?.id ?? children[0].id);
                this.activeResultIndex = 0;
                this.renderResolution({ resolution: this.controller.getResolution() });
            } else {
                this.updateResultSelectionVisuals();
            }
        }
        return result;
    }

    updateResultSelectionVisuals() {
        const cards = this.railDeck.querySelectorAll('.jamos-search-result-card');
        const manual = this.isManualWheel();
        const committed = this.manualCommittedByRoute?.get(this.manualSectionRoute ?? 'home');
        if (manual && this.layoutMode === SEARCH_LAYOUT.GRID) {
            const rows = Math.ceil(this.visibleEntries.length / 2);
            this.railDeck?.style?.setProperty?.('--portrait-grid-frame-height',
                `${rows >= 3 ? 390 : rows === 2 ? 340 : 220}px`);
        } else {
            this.railDeck?.style?.removeProperty?.('--portrait-grid-frame-height');
        }
        cards.forEach((card, index) => {
            const selected = manual ? committed === card.dataset.entryId : index === this.activeResultIndex;
            card.classList.toggle('is-active', selected);
            if (manual) card.classList.toggle('is-browsing', index === this.activeResultIndex);
            else card.classList.remove?.('is-browsing');
            card.setAttribute('aria-current', selected ? 'true' : 'false');
            // Portrait Peek Off bends the connected surface around the current
            // selection. Grid cards share a row pose; one tile keeps the focus.
            const grid = this.layoutMode === SEARCH_LAYOUT.GRID;
            const row = grid ? Math.floor(index / 2) : index;
            const browseRow = grid ? Math.floor(this.activeResultIndex / 2) : this.activeResultIndex;
            const rowCount = grid ? Math.ceil(this.visibleEntries.length / 2) : this.visibleEntries.length;
            const directOffset = row - browseRow;
            const wrapBias = Math.floor((rowCount - 1) / 2);
            const offset = manual && !this.manualSectionRoute && rowCount > 1
                ? (directOffset + wrapBias + rowCount) % rowCount - wrapBias
                : directOffset;
            const distance = Math.abs(offset);
            const viewportHeight = this.railViewport?.clientHeight ?? 500;
            const radius = grid
                ? Math.min(440, Math.max(350, viewportHeight * .75))
                : Math.min(310, Math.max(185, viewportHeight * .54));
            const angle = Math.max(-1.35, Math.min(1.35, offset * (grid ? .30 : .32)));
            const visible = !manual || distance <= (grid ? 1 : 3);
            const depth = (Math.cos(angle) - 1) * radius * (grid ? 2.8 : 1);
            const fullWidthGridRow = grid && index === this.visibleEntries.length - 1 && index % 2 === 0;
            card.style?.setProperty?.('--portrait-wheel-y', `${(Math.sin(angle) * radius).toFixed(1)}px`);
            card.style?.setProperty?.('--portrait-wheel-z', `${(48 + depth).toFixed(1)}px`);
            card.style?.setProperty?.('--portrait-wheel-tilt', `${(-angle * 180 / Math.PI).toFixed(1)}deg`);
            card.style?.setProperty?.('--portrait-wheel-scale', (1 - Math.min(distance, 3) * (grid ? .028 : .018)).toFixed(3));
            card.style?.setProperty?.('--portrait-wheel-alpha', visible ? '1' : '0');
            card.style?.setProperty?.('--portrait-wheel-hit', visible ? 'auto' : 'none');
            card.style?.setProperty?.('--portrait-wheel-layer', String(10 - Math.min(distance, 9)));
            const gridYaw = this.curvatureMode === SEARCH_CURVATURE.ARCH ? 10 : 6;
            card.style?.setProperty?.('--portrait-grid-turn',
                `${fullWidthGridRow ? 0 : index % 2 === 0 ? -gridYaw : gridYaw}deg`);
            if (manual) {
                card.tabIndex = visible ? 0 : -1;
                card.setAttribute('aria-hidden', visible ? 'false' : 'true');
            } else {
                card.tabIndex = 0;
                card.removeAttribute?.('aria-hidden');
            }
        });
    }

    moveResultSelection(delta, focus = true) {
        if (!this.visibleEntries.length) return;
        const requested = this.activeResultIndex + delta;
        this.activeResultIndex = this.isManualWheel() && this.manualSectionRoute
            ? Math.max(0, Math.min(this.visibleEntries.length - 1, requested))
            : (requested % this.visibleEntries.length + this.visibleEntries.length) % this.visibleEntries.length;
        if (this.isManualWheel()) {
            this.manualBrowseByRoute.set(this.manualSectionRoute ?? 'home', this.activeResultIndex);
            if (focus && this.layoutMode === SEARCH_LAYOUT.GRID)
                this.wheelGridColumn = this.activeResultIndex % 2;
        }
        this.updateResultSelectionVisuals();
        const active = this.railDeck.querySelector(`.jamos-search-result-card[data-result-index="${this.activeResultIndex}"]`);
        if (focus) active?.focus?.({ preventScroll: true });
        this.revealSelectedResult();
        this.onSound('navigate');
    }

    revealSelectedResult() {
        const active = this.railDeck.querySelector(`.jamos-search-result-card[data-result-index="${this.activeResultIndex}"]`);
        if (!active || this.root.hidden)
            return;
        if (this.isManualWheel()) {
            this.syncWheelShift();
            return;
        }
        // Only the bounded result viewport can scroll, never the search shell.
        const viewport = this.railViewport.getBoundingClientRect();
        const rect = active.getBoundingClientRect();
        const left = rect.left < viewport.left ? rect.left - viewport.left : rect.right > viewport.right ? rect.right - viewport.right : 0;
        const top = rect.top < viewport.top ? rect.top - viewport.top : rect.bottom > viewport.bottom ? rect.bottom - viewport.bottom : 0;
        if (left || top)
            this.railViewport.scrollBy({ left, top, behavior: 'instant' });
    }

    selectBoundary(last) {
        if (!this.visibleEntries.length)
            return;
        this.activeResultIndex = last ? this.visibleEntries.length - 1 : 0;
        if (this.isManualWheel()) this.manualBrowseByRoute.set(this.manualSectionRoute ?? 'home', this.activeResultIndex);
        this.updateResultSelectionVisuals();
        this.revealSelectedResult();
    }

    // #endregion

    commitActiveResult() {
        this.voice.cancel();
        const entry = this.visibleEntries[this.activeResultIndex];
        if (entry && this.isManualWheel()) {
            const card = this.railDeck.querySelector(`.jamos-search-result-card[data-result-index="${this.activeResultIndex}"]`);
            return this.activateResultCard(card);
        }
        return entry ? this.controller.commitEntry(entry) : this.controller.dispatch({ type: JAMOS_SEARCH_INPUT_EVENT.COMMIT });
    }

    resolveKeyValue(value, code) {
        const shifted = this.keyboardModifier === KEYBOARD_MODIFIER.SHIFT || this.keyboardModifier === KEYBOARD_MODIFIER.CAPS_SHIFT;
        const caps = this.keyboardModifier === KEYBOARD_MODIFIER.CAPS || this.keyboardModifier === KEYBOARD_MODIFIER.CAPS_SHIFT;
        if (/^Key[A-Z]$/.test(code))
            return shifted !== caps ? value.toUpperCase() : value.toLowerCase();
        return shifted ? (SHIFTED_SYMBOLS[value] ?? value) : value;
    }

    syncModifierVisuals() {
        this.keyDefinitions.forEach((def, button) => {
            const action = button.dataset.action;
            if (action === 'shift' || action === 'caps') {
                const pressed = action === 'shift'
                    ? this.keyboardModifier === 'shift' || this.keyboardModifier === 'caps-shift'
                    : this.keyboardModifier === 'caps' || this.keyboardModifier === 'caps-shift';
                button.setAttribute('aria-pressed', String(pressed));
            }
            if (action === 'append' && def.value.trim() && !def.code.startsWith('Symbol-')) {
                const value = this.resolveKeyValue(def.value, def.code);
                const glyph = button.querySelector('.jamos-search-key-glyph');
                if (glyph) glyph.textContent = def.code.startsWith('Key') ? (value === value.toUpperCase() ? value : def.label) : value;
                button.setAttribute('aria-label', value);
            }
        });
    }

    transitionModifier(action) {
        this.keyboardModifier = MODIFIER_TRANSITIONS[this.keyboardModifier]?.[action] ?? this.keyboardModifier;
        this.syncModifierVisuals();
    }

    moveDialogFocus(direction) {
        const controls = Array.from(this.root.querySelectorAll('button:not(:disabled), input:not([tabindex="-1"])'))
            .filter(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden');
        if (!controls.length)
            return;
        const index = controls.indexOf(document.activeElement);
        const next = index < 0 ? (direction > 0 ? 0 : controls.length - 1) : (index + direction + controls.length) % controls.length;
        controls[next].focus({ preventScroll: true });
    }

    // #region Keyboard text target and swipe composition
    getKeyboardTextSnapshot() {
        const target = this.welcomeTarget;
        return target
            ? { value: target.value, caret: this.welcomeCaret, context: 'welcome' }
            : { value: this.controller.getQuery(), caret: Math.max(0, Math.min(this.controller.getQuery().length, this.keyboardCaret)), context: 'search' };
    }

    setKeyboardText(value, caret, kind = 'jamos-swipe') {
        this.dispatchManualInput({
            type: JAMOS_SEARCH_INPUT_EVENT.REPLACE, value, caret,
            source: { kind },
        });
        if (this.welcomeTarget) {
            this.welcomeCaret = Math.max(0, Math.min(this.welcomeTarget.value.length, caret));
            try { this.welcomeTarget.setSelectionRange(this.welcomeCaret, this.welcomeCaret); } catch { }
        }
        else {
            this.keyboardCaret = Math.max(0, Math.min(this.controller.getQuery().length, caret));
            if (this.searchInput?.dataset) this.searchInput.dataset.keyboardCaret = String(this.keyboardCaret);
        }
    }

    clearKeyboardCandidates() {
        if (!this.keyboardCandidates) return;
        this.keyboardCandidates.replaceChildren();
        this.keyboardCandidates.hidden = true;
        this.keyboardCandidateIndex = -1;
    }

    syncKeyboardCandidateSelection() {
        const buttons = Array.from(this.keyboardCandidates?.querySelectorAll('.jamos-keyboard-candidate') ?? []);
        buttons.forEach((button, index) => {
            const active = index === this.keyboardCandidateIndex;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-selected', String(active));
        });
    }

    moveKeyboardCandidate(delta) {
        const buttons = Array.from(this.keyboardCandidates?.querySelectorAll('.jamos-keyboard-candidate') ?? []);
        if (this.keyboardCandidates?.hidden || !buttons.length)
            return false;
        const start = this.keyboardCandidateIndex < 0
            ? delta > 0 ? 0 : buttons.length - 1 : this.keyboardCandidateIndex;
        this.keyboardCandidateIndex = Math.max(0, Math.min(buttons.length - 1, start + (this.keyboardCandidateIndex < 0 ? 0 : delta)));
        this.syncKeyboardCandidateSelection();
        this.onSound('navigate');
        return true;
    }

    commitKeyboardCandidate() {
        const button = this.keyboardCandidates?.querySelectorAll('.jamos-keyboard-candidate')?.[this.keyboardCandidateIndex];
        if (!button)
            return false;
        button.click();
        return true;
    }

    moveKeyboardDirectionalAction(delta) {
        if (this.moveKeyboardCandidate(delta))
            return;
        const axis = this.root.dataset.keyboardNavigationAxis ?? 'horizontal';
        if (this.welcomeTarget)
            return this.moveWelcomeCaret(delta);
        if (axis === 'horizontal' && this.controller.getQuery().length)
            return this.moveKeyboardCaret(delta);
        return this.isManualWheel() ? this.rollManualWheel(delta) : this.moveResultSelection(delta);
    }

    showKeyboardCandidates(candidates) {
        this.clearKeyboardCandidates();
        if (!this.keyboardPreferences.getSnapshot().visibleSuggestions || !this.lastSwipeEdit) return;
        candidates.slice(0, 3).forEach(candidate => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'jamos-keyboard-candidate';
            button.textContent = candidate.word;
            button.setAttribute('role', 'option');
            button.setAttribute('aria-selected', 'false');
            button.addEventListener('click', () => {
                const range = this.lastSwipeEdit;
                const snapshot = this.getKeyboardTextSnapshot();
                if (!range || snapshot.context !== range.context ||
                    snapshot.value.slice(range.start, range.end) !== range.value) return;
                const replacement = candidate.word + range.trailing;
                this.setKeyboardText(snapshot.value.slice(0, range.start) + replacement +
                    snapshot.value.slice(range.end), range.start + replacement.length, 'jamos-swipe');
                this.lastSwipeEdit = { ...range, end: range.start + replacement.length, value: replacement };
                this.clearKeyboardCandidates();
            });
            this.keyboardCandidates.appendChild(button);
        });
        this.keyboardCandidates.hidden = !this.keyboardCandidates.childElementCount;
        this.syncKeyboardCandidateSelection();
    }

    showKeyboardNextWordPredictions() {
        const preferences = this.keyboardPreferences.getSnapshot();
        this.clearKeyboardCandidates();
        if (!preferences.nextWordPrediction) return;
        const snapshot = this.getKeyboardTextSnapshot();
        const before = snapshot.value.slice(0, snapshot.caret);
        if (!/\s$/.test(before)) return; // Only predict after explicit word separation.
        const last = before.trim().match(/([a-z]+)$/i)?.[1] ?? '';
        const words = getKeyboardNextWordCandidates(last);
        words.forEach(word => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'jamos-keyboard-candidate';
            button.textContent = word;
            button.setAttribute('role', 'option');
            button.setAttribute('aria-selected', 'false');
            button.addEventListener('click', () => {
                const current = this.getKeyboardTextSnapshot();
                if (current.value !== snapshot.value || current.caret !== snapshot.caret ||
                    current.context !== snapshot.context) return;
                const spacer = /\s$/.test(current.value.slice(0,current.caret)) ? '' : ' ';
                const inserted = spacer + word + (preferences.automaticSpacing ? ' ' : '');
                this.setKeyboardText(current.value.slice(0,current.caret) + inserted +
                    current.value.slice(current.caret), current.caret + inserted.length, 'jamos-swipe');
                this.clearKeyboardCandidates();
            });
            this.keyboardCandidates.appendChild(button);
        });
        this.keyboardCandidates.hidden = words.length === 0;
        this.syncKeyboardCandidateSelection();
    }

    applyOptionalKeyboardCorrection() {
        if (!this.keyboardPreferences.getSnapshot().automaticCorrection) return;
        const snapshot = this.getKeyboardTextSnapshot();
        const before = snapshot.value.slice(0, snapshot.caret);
        const word = before.match(/[A-Za-z]{4,}$/)?.[0] ?? '';
        if (!word) return;
        const candidate = getKeyboardLiteralCorrection(word);
        if (!candidate) return;
        const start = snapshot.caret - word.length;
        const corrected = word[0] === word[0].toUpperCase()
            ? candidate[0].toUpperCase() + candidate.slice(1) : candidate;
        this.setKeyboardText(snapshot.value.slice(0,start) + corrected +
            snapshot.value.slice(snapshot.caret), start + corrected.length, 'jamos-shortcut');
    }

    // #region Live keyboard composition across taps and swipe strokes
    /**
     * The search/Welcome target remains authoritative. Carry a provisional
     * composition forward only when the actual text, context and caret still
     * match the previous input. Never retain it across a foreign edit.
     * @param {string} character
     * @param {{value:string, caret:number, context:string}} previous
     */
    recordKeyboardCompositionTap(character, previous) {
        const session = this.keyboardWordComposition;
        const preferences = this.keyboardPreferences.getSnapshot();
        if (!session || !preferences.hybridEnabled || !preferences.swipeEnabled ||
            !/^[a-z]$/i.test(character) ||
            session.value !== previous.value || session.end !== previous.caret ||
            session.context !== previous.context) {
            this.keyboardWordComposition = null;
            return;
        }
        const current = this.getKeyboardTextSnapshot();
        const expected = previous.value.slice(0, previous.caret) + character +
            previous.value.slice(previous.caret);
        if (current.value !== expected || current.caret !== previous.caret + character.length ||
            current.context !== previous.context) {
            this.keyboardWordComposition = null;
            return;
        }
        this.keyboardWordComposition = {
            ...session,
            value: current.value,
            end: current.caret,
            segments: session.segments.concat({ kind: 'tap', text: character.toLowerCase() }),
        };
    }
    // #endregion

    finishKeyboardInteraction(outcome, gesture, event) {
        const keyEl = document.elementFromPoint(event.clientX, event.clientY)?.closest?.('.jamos-search-key');
        const actions = {
            tap: () => {
                switch (keyEl === gesture.keyEl && !keyEl?.disabled) {
                    case true: this.activateVirtualKey(keyEl.dataset.action, keyEl.dataset.value, keyEl.dataset.code); break;
                }
            },
            word: () => this.commitKeyboardSwipe(outcome.points, gesture),
            shortcut: () => this.handleKeyboardEscapeShortcut(keyEl?.dataset.code),
            scrub: () => this.handleKeyboardCursorScrub(outcome.deltaX, gesture),
            delete: () => this.handleKeyboardWordDelete(outcome.deltaX, gesture),
        };
        actions[outcome.kind]?.();
    }

    commitKeyboardSwipe(points, gesture) {
        const preferences = this.keyboardPreferences.getSnapshot();
        this.keyboardSwipeResult = 'recognizing';
        if (!preferences.swipeEnabled || points.length < 2) { this.keyboardSwipeResult = 'inactive'; return; }
        const snapshot = this.getKeyboardTextSnapshot();
        if (snapshot.value !== gesture.textSnapshot?.value || snapshot.caret !== gesture.textSnapshot?.caret ||
            snapshot.context !== gesture.textSnapshot?.context) { this.keyboardSwipeResult = 'target-changed'; return; }

        const geometry = resolveKeyboardLetterGeometry(this.keyboard);
        this.swipeDecoder.updateGeometry(geometry);
        const left = snapshot.value.slice(0, snapshot.caret);
        const typed = left.match(/[a-z]+$/i)?.[0] ?? '';
        const beforePrefix = left.slice(0, left.length - typed.length);
        const prior = beforePrefix.match(/([a-z]+)[^a-z]*$/i)?.[1] ?? '';
        const context = preferences.contextualRecognition ? prior : '';

        // An unfinished stroke may be followed by taps and more strokes.
        // Keep the sequence only while the real target is unchanged.
        const live = this.keyboardWordComposition;
        const extending = preferences.hybridEnabled && live &&
            live.value === snapshot.value && live.end === snapshot.caret &&
            live.context === snapshot.context;
        const segments = extending ? live.segments.concat({ kind: 'swipe', points }) :
            typed && preferences.hybridEnabled
                ? [{ kind: 'tap', text: typed }, { kind: 'swipe', points }]
                : [{ kind: 'swipe', points }];
        const composed = preferences.hybridEnabled && (typed || extending)
            ? this.swipeDecoder.decodeComposition(segments, { precedingWord: context })
            : null;
        const legacyHybrid = !extending && preferences.hybridEnabled && typed.length > 0
            ? this.swipeDecoder.decode(points, { prefix: typed, precedingWord: context })
            : null;
        const hybrid = composed?.disposition === 'confident' ? composed
            : legacyHybrid?.word ? legacyHybrid : composed?.word ? composed : null;
        let resolved = hybrid?.word ? hybrid : this.swipeDecoder.decode(points, {
            precedingWord: preferences.contextualRecognition ? typed : '',
        });
        let literalFallback = false;
        if (!resolved.word) {
            const literal = resolveKeyboardCompositionLiteral(segments, geometry);
            if (literal) {
                resolved = Object.freeze({ word: literal, confidence: 0, disposition: 'literal', candidates: Object.freeze([]) });
                literalFallback = true;
            }
            else {
                this.keyboardSwipeResult = 'unrecognized';
                this.keyboardWordComposition = preferences.hybridEnabled ? {
                    start: extending ? live.start : snapshot.caret - (typed.length || 0),
                    end: snapshot.caret, value: snapshot.value,
                    context: snapshot.context, segments, pending: true,
                } : null;
                this.lastSwipeEdit = null;
                this.clearKeyboardCandidates();
                return;
            }
        }

        const combining = !!hybrid?.word || literalFallback;
        const start = combining
            ? extending && (hybrid === composed || literalFallback) ? live.start : snapshot.caret - typed.length
            : snapshot.caret;
        const body = snapshot.value.slice(0, start);
        const suffix = snapshot.value.slice(snapshot.caret);
        const spacer = !combining && body && !/[\s('"/-]$/.test(body) ? ' ' : '';
        const trailing = preferences.automaticSpacing && (!suffix || !/^\s/.test(suffix)) ? ' ' : '';
        const incoming = spacer + resolved.word + trailing;
        const next = body + incoming + suffix;
        if (snapshot.context === 'welcome' && this.welcomeTarget?.maxLength >= 0 &&
            next.length > this.welcomeTarget.maxLength) { this.keyboardSwipeResult = 'length-limit'; return; }

        this.setKeyboardText(next, start + incoming.length);
        this.keyboardSwipeResult = 'committed';
        this.keyboardWordComposition = preferences.hybridEnabled && !trailing ? {
            start: start + spacer.length, end: start + incoming.length,
            value: next, context: snapshot.context,
            // A completed standalone swipe can also start a longer hybrid
            // word when automatic spacing is intentionally switched off.
            segments: combining ? segments : [{ kind: 'swipe', points }],
            pending: false,
        } : null;
        this.transitionModifier('consume');
        this.lastSwipeEdit = {
            start: start + spacer.length, end: start + incoming.length,
            value: resolved.word + trailing, trailing, context: snapshot.context,
        };
        if (preferences.visibleSuggestions) this.showKeyboardCandidates(resolved.candidates);
        else this.showKeyboardNextWordPredictions();
        this.onSound('key');
    }

    handleKeyboardCursorScrub(deltaX, gesture) {
        if (!this.welcomeTarget || this.getKeyboardTextSnapshot().context !== 'welcome') return;
        const width = gesture.keyEl.getBoundingClientRect().width;
        this.moveWelcomeCaret(Math.round(deltaX / Math.max(8, width / 7)));
    }

    handleKeyboardWordDelete(deltaX, gesture) {
        if (deltaX > -16) return;
        const snapshot = this.getKeyboardTextSnapshot();
        if (snapshot.value !== gesture.textSnapshot?.value) return;
        let start = snapshot.caret;
        const count = Math.max(1, Math.min(5, Math.ceil(-deltaX / 46)));
        for (let n = 0; n < count && start > 0; n++) {
            const prefix = snapshot.value.slice(0, start);
            const match = prefix.match(/\s*\S+\s*$/);
            start = match ? start - match[0].length : Math.max(0, start - 1);
        }
        this.setKeyboardText(snapshot.value.slice(0, start) + snapshot.value.slice(snapshot.caret), start, 'jamos-shortcut');
        this.clearKeyboardCandidates();
    }

    handleKeyboardEscapeShortcut(code) {
        if (!this.keyboardPreferences.getSnapshot().escShortcutsEnabled) return;
        const snapshot = this.getKeyboardTextSnapshot();
        const action = {
            KeyA: () => { this.keyboardSelectionPending = true; },
            KeyC: () => { this.keyboardClipboard = snapshot.value; },
            KeyX: () => { this.keyboardClipboard = snapshot.value; this.setKeyboardText('', 0, 'jamos-shortcut'); },
            KeyV: () => {
                const text = this.keyboardSelectionPending ? this.keyboardClipboard : snapshot.value + this.keyboardClipboard;
                this.keyboardSelectionPending = false;
                this.setKeyboardText(text, text.length, 'jamos-shortcut');
            },
            KeyZ: () => {
                const last = this.keyboardUndoHistory.pop();
                if (!last || last.context !== snapshot.context) return;
                this.keyboardRedoHistory.push(snapshot);
                this.setKeyboardText(last.value, last.caret, 'jamos-undo');
            },
            KeyY: () => {
                const last = this.keyboardRedoHistory.pop();
                if (!last || last.context !== snapshot.context) return;
                this.keyboardUndoHistory.push(snapshot);
                this.setKeyboardText(last.value, last.caret, 'jamos-redo');
            },
            KeyT: () => { this.keyboardPage = KEYBOARD_PAGE.SYMBOLS; this.syncKeyboardPage(); },
        };
        action[code]?.();
        this.clearKeyboardCandidates();
    }
    // #endregion

    activateVirtualKey(action, value, code) {
        if (!this.isOpen() || this.inputMode !== SEARCH_INPUT_MODE.JAMOS)
            return;
        const source = { kind: 'jamos-keyboard' };
        const actions = Object.freeze({
            append: () => {
                const previous = this.getKeyboardTextSnapshot();
                const character = this.resolveKeyValue(value, code);
                if (character === ' ') this.applyOptionalKeyboardCorrection();
                this.dispatchManualInput({ type: JAMOS_SEARCH_INPUT_EVENT.APPEND, value: character, source });
                this.recordKeyboardCompositionTap(character, previous);
                this.transitionModifier('consume');
            },
            backspace: () => {
                this.keyboardWordComposition = null;
                this.dispatchManualInput({ type: JAMOS_SEARCH_INPUT_EVENT.BACKSPACE, source });
            },
            commit: () => this.commitKeyboardCandidate()
                || (this.welcomeTarget ? this.closeWelcomeKeyboard('name-confirm') : this.commitActiveResult()),
            escape: () => this.backFromManualSection(),
            previous: () => this.moveKeyboardDirectionalAction(-1),
            next: () => this.moveKeyboardDirectionalAction(1),
            first: () => this.welcomeTarget ? this.moveWelcomeCaret(-this.welcomeTarget.value.length) : this.selectBoundary(false),
            last: () => this.welcomeTarget ? this.moveWelcomeCaret(this.welcomeTarget.value.length) : this.selectBoundary(true),
            theme: () => this.setTheme(this.themeMode === SEARCH_THEME.DARK ? SEARCH_THEME.LIGHT : SEARCH_THEME.DARK),
            shift: () => this.transitionModifier('shift'),
            caps: () => this.transitionModifier('caps'),
            tab: () => this.moveDialogFocus(1),
            page: () => {
                this.keyboardPage = Object.values(KEYBOARD_PAGE).includes(value) ? value : KEYBOARD_PAGE.LETTERS;
                this.syncKeyboardPage();
                this.root.focus({ preventScroll: true });
            },
            noop: () => undefined,
        });
        if (action !== 'append' && action !== 'backspace') this.keyboardWordComposition = null;
        actions[action]?.();
        if (action === 'append' || action === 'backspace') this.showKeyboardNextWordPredictions();
        this.pulseKeyVisual(code, value);
        if (action !== 'noop')
            this.onSound('key');
    }

    handlePhysicalKeyDown(event) {
        const state = this.lifecycle.getState();
        if (state === WEB_SEARCH_RAIL_LIFECYCLE.CLOSED)
            return;
        // During closing, no keystroke is allowed to reach the base CardRail.
        if (state === WEB_SEARCH_RAIL_LIFECYCLE.CLOSING) {
            event.stopImmediatePropagation();
            event.preventDefault();
            return;
        }
        this.setKeyVisual(event.code, event.key, true);
        if (this.welcomeTarget) {
            event.stopImmediatePropagation();
            const native = this.inputMode === SEARCH_INPUT_MODE.SYSTEM && document.activeElement === this.welcomeTarget;
            if (event.key === 'Escape') {
                event.preventDefault();
                if (document.fullscreenElement === document.documentElement) document.exitFullscreen?.().catch(() => undefined);
                else this.closeWelcomeKeyboard('physical-escape');
                return;
            }
            if (event.key === 'Enter' && !event.isComposing && (native || !document.activeElement?.closest?.('button'))) {
                event.preventDefault();
                this.closeWelcomeKeyboard('name-confirm');
                return;
            }
            if (native || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
            if (event.key === 'Tab') { event.preventDefault(); this.moveDialogFocus(event.shiftKey ? -1 : 1); return; }
            if (document.activeElement?.closest?.('button') && ['Enter', ' '].includes(event.key)) return;
            const handlers = {
                Backspace: () => this.editWelcomeName({ type: JAMOS_SEARCH_INPUT_EVENT.BACKSPACE }),
                Delete: () => this.editWelcomeName({ type: JAMOS_SEARCH_INPUT_EVENT.BACKSPACE }),
                ArrowLeft: () => this.moveWelcomeCaret(-1),
                ArrowRight: () => this.moveWelcomeCaret(1),
                Home: () => this.moveWelcomeCaret(-this.welcomeTarget.value.length),
                End: () => this.moveWelcomeCaret(this.welcomeTarget.value.length),
            };
            const action = handlers[event.key];
            if (action) { event.preventDefault(); action(); }
            else if (event.key.length === 1) {
                event.preventDefault();
                this.editWelcomeName({ type: JAMOS_SEARCH_INPUT_EVENT.APPEND, value: event.key });
            }
            return;
        }
        const systemTyping = this.inputMode === SEARCH_INPUT_MODE.SYSTEM && document.activeElement === this.searchInput;
        const shortcut = event.ctrlKey || event.metaKey || event.altKey;
        event.stopImmediatePropagation();
        if (event.key === 'Tab') {
            event.preventDefault();
            this.moveDialogFocus(event.shiftKey ? -1 : 1);
            return;
        }
        if (event.key === 'Escape') {
            event.preventDefault();
            if (document.fullscreenElement === document.documentElement) {
                document.exitFullscreen?.().catch(() => undefined);
                return;
            }
            this.backFromManualSection();
            return;
        }
        if (systemTyping) {
            if (event.key === 'Enter' && !event.isComposing) {
                event.preventDefault();
                this.commitKeyboardCandidate() || this.commitActiveResult();
            }
            return;
        }
        const focusedButton = document.activeElement?.closest?.('button');
        if (focusedButton && this.root.contains(focusedButton) && (event.key === 'Enter' || event.key === ' ')) {
            if (event.key === 'Enter' && focusedButton.matches('.jamos-search-result-card')) {
                event.preventDefault();
                if (this.highlightResultCard(focusedButton)) this.commitActiveResult();
            }
            return; // Space/native activation selects; Enter explicitly confirms a result.
        }
        if (shortcut)
            return;
        const source = { kind: 'physical-keyboard' };
        const handlers = Object.freeze({
            Backspace: () => this.dispatchManualInput({ type: JAMOS_SEARCH_INPUT_EVENT.BACKSPACE, source }),
            Delete: () => this.dispatchManualInput({ type: JAMOS_SEARCH_INPUT_EVENT.BACKSPACE, source }),
            Enter: () => this.commitKeyboardCandidate() || this.commitActiveResult(),
            ArrowLeft: () => this.moveKeyboardDirectionalAction(-1),
            ArrowRight: () => this.moveKeyboardDirectionalAction(1),
            ArrowUp: () => this.moveKeyboardCandidate(-1) || (this.isManualWheel() ? this.rollManualWheel(-1) : this.moveResultSelection(-1)),
            ArrowDown: () => this.moveKeyboardCandidate(1) || (this.isManualWheel() ? this.rollManualWheel(1) : this.moveResultSelection(1)),
            Home: () => this.selectBoundary(false),
            End: () => this.selectBoundary(true),
            PageUp: () => this.moveResultSelection(-1),
            PageDown: () => this.moveResultSelection(1),
        });
        const special = handlers[event.key];
        if (special) {
            event.preventDefault();
            special();
            return;
        }
        if (event.key.length === 1 && !event.isComposing) {
            event.preventDefault();
            this.dispatchManualInput({ type: JAMOS_SEARCH_INPUT_EVENT.APPEND, value: event.key, source });
        }
    }

    handlePhysicalKeyUp(event) {
        if (this.lifecycle.getState() === WEB_SEARCH_RAIL_LIFECYCLE.CLOSED)
            return;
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
        this.keyboardPointerSession?.cancel('keyboard-reset');
        this.keyboard.querySelectorAll('.jamos-search-key.is-pressed').forEach((keyEl) => keyEl.classList.remove('is-pressed'));
        this.keyboardPointerGestures.clear();
        this.keyboardWordComposition = null;
        this.keyboardLiquidVisuals?.clearTrail();
        this.keyboardLiquidVisuals?.resetContact();
        this.clearKeyboardCandidates();
        this.railPointerGestures.clear();
        this.railClickGesture = null;
    }

    notifyRouteReady(route) {
        return this.controller.notifyRouteReady(route);
    }

    getDiagnostics() {
        return Object.freeze({
            lifecycle: this.lifecycle.getState(),
            layoutMode: this.layoutMode,
            curvatureMode: this.curvatureMode,
            themeMode: this.themeMode,
            inputMode: this.inputMode,
            interfacePeek: this.interfacePeek,
            controlsExpanded: this.controlsExpanded,
            voiceState: this.voiceState,
            voiceError: this.voiceError,
            query: this.controller.getQuery(),
            activeResultIndex: this.activeResultIndex,
            selectedEntryId: this.visibleEntries[this.activeResultIndex]?.id ?? null,
            keyboardProfile: this.root.dataset.keyboardProfile,
            keyboardPage: this.keyboardPage,
            keyboardModifier: this.keyboardModifier,
            keyboardCaret: this.keyboardCaret,
            keyboardNavigationAxis: this.root.dataset.keyboardNavigationAxis ?? 'horizontal',
            keyboardHeightRatio: this.keyboardHeightRatio,
            keyboardHeight: this.keyboard.getBoundingClientRect?.().height ?? 0,
            keyboardInteraction: this.keyboardPointerSession?.report(),
            keyboardSwipeEnabled: this.keyboardPreferences.getSnapshot().swipeEnabled,
            keyboardTrailMaterial: this.keyboardPreferences.getSnapshot().trailMaterial,
            keyboardTrail: this.keyboardLiquidVisuals?.report(),
            keyboardSwipeResult: this.keyboardSwipeResult ?? 'idle',
            resolution: this.controller.getResolution(),
            transaction: this.controller.transaction.getState(),
            indexedEntryCount: this.entries.length + this.sectionEntries.length,
            indexedSectionCount: this.sectionEntries.length,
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
        this.keyboardPointerSession?.dispose();
        this.unsubscribeKeyboardPreferences?.();
        this.keyboardLiquidVisuals?.dispose();
        this.cancelLifecycleCompletion();
        this.cancelResultMotion();
        this.setInterfacePeek(false);
        const wasWelcome = !!this.welcomeTarget;
        this.releaseWelcomeContext();
        this.windowEvents.abort();
        this.archObserver?.disconnect();
        window.dispatchEvent(new CustomEvent('jamos:search-workspace-ownership', { detail: { root: null } }));
        if (!wasWelcome && this.lifecycle.getState() !== WEB_SEARCH_RAIL_LIFECYCLE.CLOSED) {
            this.closeReason = 'dispose';
            this.onPresentationReleaseStart(this.closeReason);
            document.body.classList.remove('jamos-search-card-rail-active');
            this.onPresentationReleased(this.closeReason);
        }
        this.voice.cancel();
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

export { JAMOS_SEARCH_TX_EFFECT, JAMOS_SEARCH_SELECTION_DISPOSITION };


