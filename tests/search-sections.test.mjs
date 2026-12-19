import test from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS } from '../site/src/sections.js';
import {
    buildJamOSSearchCardIndex, buildJamOSSearchLandingEntries,
    buildJamOSSearchSectionIndex, JAMOS_SEARCH_ENTRY_KIND as K,
} from '../site/src/search/JamOSSearchIndex.js';
import { JamOSSearchResolver } from '../site/src/search/JamOSSearchResolver.js';
import { JamOSSearchController, JAMOS_SEARCH_INPUT_EVENT as I } from '../site/src/search/JamOSSearchController.js';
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
        searchInput: {}, landingEntries: sections.filter(e => e.landing), entriesByRoute,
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
