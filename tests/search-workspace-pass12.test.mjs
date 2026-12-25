import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { JamOSWebSearchCardRail as Rail } from '../site/src/web/search-card-rail/JamOSWebSearchCardRail.js';
import { WebSearchCardRailLifecycleMachine as Machine, WEB_SEARCH_RAIL_EVENT as E } from '../site/src/web/search-card-rail/WebSearchCardRailLifecycleMachine.js';

const proto = Rail.prototype;
test('Peek audio clearance tracks the search header, utility height and keyboard edge', () => {
    const properties = new Map();
    const style = { setProperty: (name, value) => properties.set(name, value), removeProperty: name => properties.delete(name) };
    const previous = globalThis.document;
    globalThis.document = { body: { style }, getElementById: id => ({ offsetHeight: id === 'a11y-btn' ? 44 : 48 }) };
    try {
        const view = Object.create(proto);
        Object.assign(view, {
            interfacePeek: true, controlsExpanded: false,
            searchHeader: { getBoundingClientRect: () => ({ bottom: 112 }) },
            railControls: { scrollHeight: 42 },
            keyboard: { getBoundingClientRect: () => ({ top: 520 }) },
        });
        view.syncPeekChrome();
        assert.equal(properties.get('--jamos-search-peek-pill-top'), '124px');
        assert.equal(properties.get('--jamos-search-peek-audio-top'), '182px');
        assert.equal(properties.get('--jamos-search-peek-keyboard-top'), '520px');
        view.interfacePeek = false;
        view.syncPeekChrome();
        assert.equal(properties.size, 0);
    } finally { globalThis.document = previous; }
});

test('Peek keeps the playlist visible and bounds its list above the keyboard', () => {
    const css = fs.readFileSync(new URL('../site/assets/web/search-card-rail.css', import.meta.url), 'utf8');
    assert.match(css, /body\.jamos-search-interface-peek #playlist-ui-root\.expanded \.pl-list-container/);
    assert.match(css, /--jamos-search-peek-keyboard-top/);
    assert.match(css, /#media-player-root\[data-mp-state="expanded"\]/);
    assert.doesNotMatch(css, /body\.jamos-search-interface-peek :is\([^)]*#playlist-ui-root/);
});
const nextMicrotask = () => new Promise(resolve => setImmediate(resolve));
function deferred() {
    let resolve, reject;
    const finished = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { finished, resolve, reject };
}
function cssTransition(property, role, d = deferred()) {
    return { ...d, transitionProperty: property, effect: { target: {
        matches: () => role !== 'portal', classList: { contains: name => role === 'card' && name === 'jamos-search-result-card' }
    } } };
}
function motionView(initial, animations, reduced = false) {
    const machine = new Machine();
    machine.dispatch(E.OPEN);
    if (initial !== 'opening') machine.dispatch(E.OPEN_COMPLETE);
    if (initial === 'closing') machine.dispatch(E.CLOSE);
    globalThis.window = { setTimeout, clearTimeout };
    globalThis.matchMedia = () => ({ matches: reduced });
    const view = Object.create(proto);
    Object.assign(view, {
        lifecycle: machine, transitionEpoch: 0, transitionTimer: 0,
        root: { offsetWidth: 1, getAnimations: () => animations, dataset: {} },
        resultRetirement: { contains: () => false },
        finished: [],
        finishOpenTransition() { this.cancelLifecycleCompletion(); machine.dispatch(E.OPEN_COMPLETE); this.finished.push('open'); },
        finishCloseTransition() { this.cancelLifecycleCompletion(); machine.dispatch(E.CLOSE_COMPLETE); this.finished.push('close'); },
    });
    return view;
}
test('entry waits for all owned animations, but not arch geometry or global fullscreen', async () => {
    const keys = cssTransition('transform','keyboard'), card = cssTransition('translate','card'), field = cssTransition('opacity','chrome');
    const geometry = cssTransition('transform','card'), fullscreen = cssTransition('transform','portal');
    const view = motionView('opening',[keys,card,field,geometry,fullscreen]);
    view.armLifecycleCompletion('opening');
    keys.resolve(); field.resolve(); await nextMicrotask();
    assert.equal(view.lifecycle.getState(),'opening');
    card.resolve(); await nextMicrotask();
    assert.equal(view.lifecycle.getState(),'ready');
    assert.deepEqual(view.finished,['open']);
    assert.equal(view.transitionTimer,0);
});
test('exit waits for chrome and scrim even when no virtual keyboard is visible', async () => {
    const scrim=cssTransition('opacity','scrim'), chrome=cssTransition('transform','chrome');
    const view=motionView('closing',[scrim,chrome]);
    view.inputMode='system';
    view.armLifecycleCompletion('closing');
    chrome.resolve(); await nextMicrotask();
    assert.equal(view.lifecycle.getState(),'closing');
    scrim.resolve(); await nextMicrotask();
    assert.equal(view.lifecycle.getState(),'closed');
    assert.deepEqual(view.finished,['close']);
});
test('interrupted and reversed transitions cannot complete a newer epoch', async () => {
    const older=cssTransition('transform','keyboard'), newer=cssTransition('opacity','scrim');
    const view=motionView('opening',[older]);
    view.armLifecycleCompletion('opening');
    view.lifecycle.dispatch(E.CLOSE);
    view.root.getAnimations=()=>[newer];
    view.armLifecycleCompletion('closing');
    older.reject(new Error('reversed')); await nextMicrotask();
    assert.equal(view.lifecycle.getState(),'closing');
    newer.resolve(); await nextMicrotask();
    assert.deepEqual(view.finished,['close']);
});
test('rapid close then reopen ignores retired exit completions', async () => {
    const exit=cssTransition('opacity','scrim'), entry=cssTransition('transform','chrome');
    const view=motionView('closing',[exit]);
    view.armLifecycleCompletion('closing');
    view.lifecycle.dispatch(E.OPEN);
    view.root.getAnimations=()=>[entry];
    view.armLifecycleCompletion('opening');
    exit.resolve(); await nextMicrotask();
    assert.equal(view.lifecycle.getState(),'opening');
    entry.resolve(); await nextMicrotask();
    assert.equal(view.lifecycle.getState(),'ready');
    assert.deepEqual(view.finished,['open']);
});
test('reduced motion completes synchronously without pending timer', () => {
    const view=motionView('opening',[],true);
    view.armLifecycleCompletion('opening');
    assert.equal(view.lifecycle.getState(),'ready');
    assert.equal(view.transitionTimer,0);
});
test('late resolution while closing cannot replace the outgoing cards', () => {
    const view={ lifecycle:{getState:()=> 'closing'}, searchInput:{value:'Projects'}, visibleEntries:[{id:'p'}] };
    proto.renderResolution.call(view,{resolution:{status:'empty'}});
    assert.equal(view.searchInput.value,'Projects');
    assert.deepEqual(view.visibleEntries,[{id:'p'}]);
});
test('stable result IDs reuse their real button nodes and never route retired nodes into the deck', () => {
    const make=id=>({dataset:{entryId:id},style:{setProperty(){}},remove(){ deck.children.splice(deck.children.indexOf(this),1); }});
    const a=make('a'), b=make('b'), deck={children:[a,b],insertBefore(node,before){
        if(this.children.includes(node))this.children.splice(this.children.indexOf(node),1);
        this.children.splice(before?this.children.indexOf(before):this.children.length,0,node);
    }};
    const view={
        railDeck:deck,visibleEntries:[{id:'b'},{id:'c'}],
        resultMotionEnabled:()=>false,retireResultCards(cards){cards.forEach(c=>c.remove())},
        createResultCard:entry=>make(entry.id),syncDepthArch(){},updateResultSelectionVisuals(){},revealSelectedResult(){}
    };
    proto.renderVisibleEntries.call(view);
    assert.equal(deck.children[0],b);
    assert.equal(deck.children[1].dataset.entryId,'c');
    assert.equal(deck.children[0].dataset.resultIndex,'0');
    assert(!deck.children.includes(a));
});
test('stylesheet retains both hinge stages, leaves root viewport untransformed, and separates depth pose from entry translate', () => {
    const css=fs.readFileSync(new URL('../site/assets/web/search-card-rail.css',import.meta.url),'utf8');
    assert.match(css,/rotateY\(86deg\)/);
    assert.match(css,/rotateY\(89deg\)/);
    assert.match(css,/\.jamos-search-scrim\s*\{/);
    assert.match(css,/translate: 0 0 -28px/);
    assert.match(css,/var\(--arch-z,0px\)/);
    assert.match(css,/\[data-context="welcome"\] \.jamos-search-scrim \{ display: none/);
    assert.match(css,/\.jamos-search-result-retirement\s*\{[^}]*pointer-events: none/s);
});
