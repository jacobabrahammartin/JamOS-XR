import test from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS } from '../site/src/sections.js';
import {
    buildJamOSSearchCardIndex, buildJamOSSearchLandingEntries,
    buildJamOSSearchSectionIndex, JAMOS_SEARCH_ENTRY_KIND as K,
} from '../site/src/search/JamOSSearchIndex.js';
import { JamOSSearchResolver } from '../site/src/search/JamOSSearchResolver.js';
import { JamOSSearchController, JAMOS_SEARCH_INPUT_EVENT as I } from '../site/src/search/JamOSSearchController.js';
import { JAMOS_SEARCH_SELECTION_DISPOSITION as D, JAMOS_SEARCH_TX_EVENT as E } from '../site/src/search/JamOSSearchTransaction.js?v=search-selection-10';
import { JamOSWebSearchCardRail } from '../site/src/web/search-card-rail/JamOSWebSearchCardRail.js';
import { JamOSVoiceSearchSession } from '../site/src/web/search-card-rail/JamOSVoiceSearchSession.js';

const cards = buildJamOSSearchCardIndex(SECTIONS);
const sections = buildJamOSSearchSectionIndex(SECTIONS, cards);
const all = [...sections, ...cards];
const resolver = new JamOSSearchResolver(all);
const resolve = query => resolver.resolve(query).resolution;
const section = route => sections.find(entry => entry.route === route);

test('one searchable destination per section, original five landing miniatures, Home searchable only', () => {
    assert.deepEqual(sections.map(e => e.route), ['about','projects','skills','contact','settings','home']);
    assert.deepEqual(sections.filter(e => e.landing).map(e => e.id), buildJamOSSearchLandingEntries(cards).map(e => e.id));
    assert.equal(new Set(all.map(e => e.id)).size, all.length);
    for (const e of sections) {
        assert.equal(e.kind, K.SECTION);
        assert.equal(e.sectionTitle, SECTIONS[e.route].title);
        assert.equal(e.cardIndex, 0);
    }
});

test('canonical section names, route aliases, spoken section descriptions and punctuation', () => {
    const examples = [
        ['About Me','about'],['about section','about'],['Projects','projects'],
        ['project','projects'],['projects section','projects'],['project section','projects'],
        ['Skills','skills'],['skill section','skills'],['Contact','contact'],
        ['System Config','settings'],['System Configuration','settings'],['Settings','settings'],
        ['Settings section','settings'],['Home','home'],['Projects.','projects'],
    ];
    for (const [query, route] of examples) {
        const resolution = resolve(query);
        assert.equal(resolution.status, 'unique', query);
        assert.equal(resolution.entry.id, section(route).id, query);
    }
});

test('every original card preserves title resolution, identity, route and exact displayed index', () => {
    const baseline = new JamOSSearchResolver(cards);
    for (const card of cards) {
        const original = baseline.resolve(card.title).resolution;
        const current = resolve(card.title);
        assert.deepEqual(current.matches.filter(e => e.kind === K.CARD).map(e => e.id), original.matches.map(e => e.id), card.title);
        assert.equal(current.matches.find(e => e.id === card.id)?.cardIndex, card.cardIndex);
        if (original.status === 'unique' && !current.matches.some(e => e.kind === K.SECTION)) {
            assert.equal(current.status, 'unique', card.title);
            assert.equal(current.entry.id, card.id, card.title);
        }
    }
    assert.equal(resolve('Developer Tools').status, 'no-match');
    assert.equal(resolve('not-a-real-jamos-section').status, 'no-match');
});

function render(resolution, values = {}) {
    const entriesByRoute = new Map();
    for (const entry of cards) {
        const group = entriesByRoute.get(entry.route) ?? [];
        group.push(entry);
        entriesByRoute.set(entry.route, group);
    }
    const view = {
        controller: { getQuery: () => resolution.query },
        searchInput: {}, clearQueryButton: {}, landingEntries: sections.filter(e => e.landing), entriesByRoute,
        root: { dataset: {} }, setStatus() {}, renderVisibleEntries() {},
        ...values,
    };
    JamOSWebSearchCardRail.prototype.renderResolution.call(view, { resolution });
    return view;
}

test('unique section result renders the section miniature plus contextual cards; individual card window unchanged', () => {
    const view = render(resolve('Projects'));
    assert.equal(view.visibleEntries[0].id, section('projects').id);
    assert.equal(view.activeResultIndex, 0);
    assert.equal(view.visibleEntries[1].title, 'General Project Showreel');
    const cardView = render(resolve('Arturnia'));
    assert.equal(cardView.visibleEntries[cardView.activeResultIndex].title, 'Arturnia');
    assert.ok(cardView.visibleEntries.every(e => e.kind === K.CARD));
    assert.deepEqual(render(resolve('Home')).visibleEntries.map(e => e.title), ['Home']);
});

test('partial query retains original content results even when a section matches', () => {
    const baseline = new JamOSSearchResolver(cards).resolve('s').resolution;
    const current = resolve('s');
    const view = render(current);
    assert.equal(current.status, 'ambiguous');
    assert.ok(view.visibleEntries.some(e => e.kind === K.SECTION && e.route === 'skills'));
    assert.deepEqual(view.visibleEntries.filter(e => e.kind === K.CARD).map(e => e.id), baseline.matches.slice(0,7).map(e => e.id));
    const synthetic = Array.from({length: 10}, (_, i) => ({ ...cards[0], id: 'sample-' + i, title: 'Skills card ' + i }));
    const broad = new JamOSSearchResolver([section('skills'), ...synthetic]).resolve('skills').resolution;
    assert.equal(render(broad).visibleEntries.length, 8);
    assert.equal(render(broad).visibleEntries[7].id, 'sample-6');
});

test('section commit routes and focuses the existing first displayed card; manual card target still works', () => {
    let route = 'about';
    const effects = [];
    const controller = new JamOSSearchController(all, { getActiveRoute: () => route, onEffects: e => effects.push(...e) });
    controller.dispatch({type:I.REPLACE,value:'Projects'});
    assert.equal(effects.at(-1).type, 'request-route');
    assert.equal(effects.at(-1).target.route, 'projects');
    assert.equal(controller.commitEntry(section('projects')).accepted,true);
    route = 'projects';
    controller.notifyRouteReady(route);
    assert.equal(effects.at(-1).type,'select-index');
    assert.equal(effects.at(-1).target.cardIndex,0);
    controller.reset();
    controller.dispatch({type:I.REPLACE,value:'Arturnia'});
    assert.equal(effects.at(-1).target.cardIndex,1);
    assert.equal(controller.commit().accepted,true);
    assert.equal(effects.at(-1).type,'select-index');
});

test('voice result uses the same authoritative section resolver', () => {
    let recognition;
    class Mock { constructor(){ recognition=this; } start(){} abort(){} }
    const controller = new JamOSSearchController(all, { getActiveRoute: () => 'projects' });
    const voice = new JamOSVoiceSearchSession({
        getRecognition: () => Mock, isSecure: () => true,
        onTranscript: value => controller.dispatch({ type:I.REPLACE,value,source:{kind:'voice'} }),
    });
    voice.start(); recognition.onstart();
    recognition.onresult({results:[Object.assign([{ transcript:'Skills.' }],{isFinal:true})]});
    recognition.onend();
    assert.equal(controller.getResolution().entry.id, section('skills').id);
    assert.equal(controller.getResolution().source.kind,'voice');
    assert.equal(voice.state,'complete');
});

test('explicit section click commits the background route without dismissing search; Enter confirms', () => {
    let route = 'about';
    const effects = [];
    const controller = new JamOSSearchController(all, { getActiveRoute: () => route, onEffects: batch => effects.push(...batch) });
    const chosen = section('skills');
    const result = controller.selectEntry(chosen);
    assert.equal(result.accepted, true);
    assert.equal(result.eventType, E.ENTRY_ACTIVATED);
    assert.equal(effects.length, 1);
    assert.equal(effects[0].type, 'request-route');
    assert.equal(effects[0].disposition, D.RETAIN_SEARCH);
    assert.equal(effects[0].target.entryId, chosen.id);
    assert.equal(controller.getQuery(), '');
    route = 'skills';
    controller.notifyRouteReady(route);
    assert.deepEqual(effects.slice(1).map(effect => effect.type), ['focus-index', 'select-index']);
    assert.ok(effects.every(effect => effect.disposition === D.RETAIN_SEARCH));
    const next = cards.find(entry => entry.route === 'skills' && entry.cardIndex > 0);
    assert.equal(controller.selectEntry(next).accepted, true);
    assert.equal(effects.at(-1).target.cardIndex, next.cardIndex);
    assert.equal(effects.at(-1).disposition, D.RETAIN_SEARCH);
    assert.equal(controller.commitEntry(next).accepted, true);
    assert.equal(effects.at(-1).type, 'select-index');
    assert.equal(effects.at(-1).disposition, D.CLOSE_SEARCH);
});

test('rapid clicks supersede stale route-ready events and retain exact latest card', () => {
    let active = 'projects';
    const effects = [];
    const controller = new JamOSSearchController(all, { getActiveRoute: () => active, onEffects: batch => effects.push(...batch) });
    controller.selectEntry(section('skills'));
    active = ''; // hash navigation is pending: a new root destination must be requested.
    const target = cards.find(entry => entry.route === 'projects' && entry.cardIndex > 0);
    controller.selectEntry(target);
    assert.deepEqual(effects.map(effect => effect.target.route), ['skills', 'projects']);
    assert.ok(effects[1].transactionRevision > effects[0].transactionRevision);
    assert.equal(controller.notifyRouteReady('skills').accepted, false);
    active = 'projects';
    assert.equal(controller.notifyRouteReady('projects').accepted, true);
    assert.equal(effects.at(-1).target.entryId, target.id);
    assert.equal(effects.at(-1).target.cardIndex, target.cardIndex);
    assert.equal(effects.at(-1).disposition, D.RETAIN_SEARCH);
    assert.equal(controller.notifyRouteReady('projects').accepted, false);
});

test('click highlights exactly the activated miniature and rejects a stale result node', () => {
    const entries = sections.filter(entry => entry.landing);
    const selected = [];
    const buttons = entries.map((entry,index) => ({
        dataset: {entryId: entry.id, resultIndex: String(index)},
        active: false, aria: '',
        classList: {toggle(_name, value) {buttons[index].active = value;}},
        setAttribute(name, value) {assert.equal(name, 'aria-current');this.aria = value;},
    }));
    const view = Object.assign(Object.create(JamOSWebSearchCardRail.prototype), {
        visibleEntries: entries, activeResultIndex: 0, isOpen: () => true,
        railDeck: {querySelectorAll: () => buttons},
        voice: {cancel() {}}, onSound() {},
        controller: {selectEntry(entry) {selected.push(entry.id);return entry;}},
    });
    view.updateResultSelectionVisuals();
    assert.equal(buttons[0].active,true);
    assert.equal(view.activateResultCard(buttons[3]).id,entries[3].id);
    assert.equal(view.activeResultIndex,3);
    assert.deepEqual(buttons.map(button => button.active),[false,false,false,true,false]);
    assert.equal(buttons[3].aria,'true');
    assert.equal(view.activateResultCard({dataset:{resultIndex:'0',entryId:'stale'}}),null);
    assert.equal(view.activeResultIndex,3);
    assert.deepEqual(selected,[entries[3].id]);
    assert.equal(view.activateResultCard(buttons[1]).id,entries[1].id);
    assert.deepEqual(buttons.map(button => button.active),[false,true,false,false,false]);
});

test('projected Arch hit stack resolves recessed cards even when the transparent deck intercepts', () => {
    const view = Object.assign(Object.create(JamOSWebSearchCardRail.prototype), {
        railViewport: {getBoundingClientRect: () => ({left: 0, right: 300, top: 0, bottom: 100})},
    });
    const card = {closest: () => card};
    const child = {closest: () => card};
    const deck = {closest: () => null, contains: value => value === card};
    const outside = {closest: () => outside};
    view.railDeck = deck;
    const hitCalls = [];
    globalThis.document = {
        elementsFromPoint(x,y) {hitCalls.push([x,y]);return [deck,outside,child,card];},
    };
    try {
        assert.equal(view.resolveResultCardEvent({type:'pointerdown',target:deck,clientX:125,clientY:50}),card);
        assert.equal(view.resolveResultCardEvent({type:'click',detail:1,target:deck,clientX:125,clientY:50}),card);
        assert.equal(view.resolveProjectedResultCard(301,50),null);
        assert.equal(view.resolveResultCardEvent({type:'click',detail:0,target:deck,clientX:125,clientY:50}),null);
        assert.equal(view.resolveResultCardEvent({type:'click',detail:0,target:child}),card);
        assert.deepEqual(hitCalls,[[125,50],[125,50]]);
    } finally { delete globalThis.document; }
});

test('portrait wheel browses without routing, selects explicitly, drills into section and preserves typed search', () => {
    const effects = [];
    let view;
    const controller = new JamOSSearchController(all, {
        getActiveRoute: () => 'home',
        onEffects: batch => effects.push(...batch),
        onResolution: result => view.renderResolution(result),
    });
    const landing = sections.filter(entry => entry.landing);
    const entriesByRoute = new Map();
    for (const entry of cards) {
        const group = entriesByRoute.get(entry.route) ?? [];
        group.push(entry);
        entriesByRoute.set(entry.route, group);
    }
    let buttons = [];
    const deckStyle = { setProperty() {}, removeProperty() {} };
    view = Object.assign(Object.create(JamOSWebSearchCardRail.prototype), {
        controller, landingEntries: landing, entriesByRoute, layoutMode: 'rail',
        visibleEntries: landing.slice(), activeResultIndex: 0,
        manualSectionRoute: null, manualBrowseByRoute: new Map(),
        manualCommittedByRoute: new Map(), wheelGridColumn: 0,
        root: {dataset: {orientation: 'portrait', interfacePeek: 'false', searchStatus: 'empty'}, hidden: false},
        searchInput: {}, clearQueryButton: {}, railViewport: {clientHeight: 500},
        isOpen: () => true, voice: {cancel() {}}, onSound() {}, setStatus() {},
        railDeck: {
            style: deckStyle,
            querySelectorAll: () => buttons,
            querySelector: selector => buttons.find(button => selector.includes(`data-result-index="${button.dataset.resultIndex}"`)),
        },
        renderVisibleEntries() {
            buttons = this.visibleEntries.map((entry, index) => {
                const classes = new Set();
                return {
                    dataset: {entryId: entry.id, resultIndex: String(index)},
                    offsetTop: index * 70, offsetHeight: 68,
                    style: {setProperty() {}}, focus() {},
                    classList: {
                        toggle(name, enabled) {if (enabled) classes.add(name); else classes.delete(name);},
                        remove(name) {classes.delete(name);},
                        contains(name) {return classes.has(name);},
                    },
                    setAttribute(name, value) {this[name] = value;},
                };
            });
            this.updateResultSelectionVisuals();
        },
    });
    view.renderResolution({resolution: controller.getResolution()});
    view.rollManualWheel(1);
    assert.equal(view.visibleEntries[view.activeResultIndex].route, 'projects');
    assert.equal(effects.length, 0);
    assert.equal(controller.getQuery(), '');
    assert.equal(buttons[1].classList.contains('is-browsing'), true);
    assert.equal(buttons[1].classList.contains('is-active'), false);
    assert.equal(buttons[1]['aria-current'], 'false');

    view.activateResultCard(buttons[1]);
    assert.equal(effects.at(-1).target.route, 'projects');
    assert.equal(view.manualSectionRoute, 'projects');
    assert.equal(view.visibleEntries[0].title, 'General Project Showreel');
    assert.equal(view.manualCommittedByRoute.get('home'), section('projects').id);
    view.rollManualWheel(1);
    assert.equal(effects.length, 1);
    assert.equal(buttons[0].classList.contains('is-active'), true);
    assert.equal(buttons[1].classList.contains('is-browsing'), true);
    assert.equal(buttons[1]['aria-current'], 'false');
    const child = view.visibleEntries[1];
    view.activateResultCard(buttons[1]);
    assert.equal(effects.at(-1).target.entryId, child.id);
    assert.equal(view.manualCommittedByRoute.get('projects'), child.id);
    view.backFromManualSection();
    assert.equal(view.manualSectionRoute, null);
    assert.equal(view.visibleEntries[view.activeResultIndex].route, 'projects');
    assert.equal(buttons[1].classList.contains('is-active'), true);

    controller.dispatch({type: I.REPLACE, value: 'Skills'});
    assert.equal(controller.getResolution().status, 'unique');
    assert.equal(view.root.dataset.manualWheel, 'false');
    assert.equal(view.visibleEntries[view.activeResultIndex].route, 'skills');
    assert.ok(buttons.every(button => !button.classList.contains('is-browsing')));
});

test('portrait manual wheel keeps a fixed center and bends visible rows around it', () => {
    const nodes = Array.from({length: 8}, (_, index) => {
        const props = new Map();
        return {
            dataset: {entryId: `project-${index}`},
            style: {setProperty(name, value) {props.set(name, value);}, getPropertyValue(name) {return props.get(name);}},
            classList: {toggle() {}}, setAttribute(name, value) {this[name] = value;},
            removeAttribute() {},
        };
    });
    const view = Object.assign(Object.create(JamOSWebSearchCardRail.prototype), {
        root: {dataset: {orientation: 'portrait', interfacePeek: 'false'}},
        controller: {getQuery: () => ''}, welcomeTarget: null,
        railViewport: {clientHeight: 500}, railDeck: {
            querySelectorAll: () => nodes,
            style: {setProperty(name, value) {this[name] = value;}, removeProperty(name) {delete this[name];}},
        },
        layoutMode: 'rail', activeResultIndex: 3, manualSectionRoute: 'projects',
        manualCommittedByRoute: new Map(), visibleEntries: nodes,
    });
    view.updateResultSelectionVisuals();
    const prop = (index, name) => nodes[index].style.getPropertyValue(name);
    assert.equal(prop(3, '--portrait-wheel-y'), '0.0px');
    assert.equal(prop(3, '--portrait-wheel-tilt'), '0.0deg');
    assert.ok(parseFloat(prop(2, '--portrait-wheel-y')) < 0);
    assert.ok(parseFloat(prop(4, '--portrait-wheel-y')) > 0);
    assert.ok(parseFloat(prop(2, '--portrait-wheel-z')) < parseFloat(prop(3, '--portrait-wheel-z')));
    assert.equal(prop(7, '--portrait-wheel-alpha'), '0');
    assert.equal(nodes[7].tabIndex, -1);
    assert.equal(nodes[7]['aria-hidden'], 'true');

    view.layoutMode = 'grid';
    view.activeResultIndex = 3;
    view.updateResultSelectionVisuals();
    assert.equal(prop(2, '--portrait-wheel-y'), '0.0px');
    assert.equal(prop(3, '--portrait-wheel-y'), '0.0px');
    assert.equal(prop(2, '--portrait-grid-turn'), '-6deg');
    assert.equal(prop(3, '--portrait-grid-turn'), '6deg');
    assert.ok(parseFloat(prop(0, '--portrait-wheel-y')) < -100);
    assert.ok(parseFloat(prop(4, '--portrait-wheel-y')) > 100);
    assert.ok(parseFloat(prop(4, '--portrait-wheel-z')) < parseFloat(prop(3, '--portrait-wheel-z')) - 40);
    assert.equal(prop(6, '--portrait-wheel-alpha'), '0');
    assert.equal(view.railDeck.style['--portrait-grid-frame-height'], '390px');
    view.curvatureMode = 'original';
    view.archButton = {setAttribute() {}};
    view.syncDepthArch = () => undefined;
    view.onSound = () => undefined;
    view.toggleCurvature();
    assert.equal(view.curvatureMode, 'arch');
    assert.equal(view.root.dataset.curvature, 'arch');
    assert.equal(prop(2, '--portrait-grid-turn'), '-10deg');
    assert.equal(prop(3, '--portrait-grid-turn'), '10deg');
    assert.equal(prop(2, '--portrait-wheel-y'), '0.0px');

    view.layoutMode = 'rail';
    view.manualSectionRoute = null;
    view.visibleEntries = nodes.slice(0, 5);
    view.activeResultIndex = 0;
    view.railDeck.querySelectorAll = () => nodes.slice(0, 5);
    view.updateResultSelectionVisuals();
    assert.ok(parseFloat(prop(4, '--portrait-wheel-y')) < 0);
    assert.ok(parseFloat(prop(1, '--portrait-wheel-y')) > 0);

    view.layoutMode = 'grid';
    view.activeResultIndex = 2;
    view.updateResultSelectionVisuals();
    assert.equal(prop(4, '--portrait-grid-turn'), '0deg');
    assert.equal(prop(4, '--portrait-wheel-alpha'), '1');
    view.visibleEntries = nodes.slice(0, 2);
    view.railDeck.querySelectorAll = () => nodes.slice(0, 2);
    view.activeResultIndex = 0;
    view.updateResultSelectionVisuals();
    assert.equal(view.railDeck.style['--portrait-grid-frame-height'], '220px');
});
