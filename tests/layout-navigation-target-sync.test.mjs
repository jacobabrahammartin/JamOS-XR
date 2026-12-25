import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const main = readFileSync(new URL('../site/src/main.js', import.meta.url), 'utf8');
const card = readFileSync(new URL('../site/src/CardRail.js', import.meta.url), 'utf8');
const start = main.indexOf('function getLayoutNavigationFocusIndex()');
const end = main.indexOf('function navigateLayoutControl(delta)', start);
assert.ok(start >= 0 && end > start, 'Navigation source must be present');
const controls = main.slice(start, end);

const makeElement = () => ({
    disabled: false, hidden: false, dataset: {}, style: {},
    setAttribute() {}, querySelector: () => ({style: {}, textContent: ''}),
});
const makeSlot = () => ({slot: makeElement(), zone: makeElement()});

function makeNavigation() {
    const rail = { length: 5, index: 0, targetIndex: 0, gridCols: 3, getFocusedIndex: () => Math.round(rail.index) };
    const previous = makeElement();
    const next = makeElement();
    const context = vm.createContext({
        rail,
        layout: 'rail',
        showLayoutSwitchButton: true,
        showDirectionalNavigationButtons: true,
        enableDirectionalGestureNavigation: true,
        layoutNavCluster: makeElement(),
        layoutNavPreviousBtn: previous,
        layoutNavNextBtn: next,
        layoutNavPreviousSlot: makeSlot(),
        layoutNavNextSlot: makeSlot(),
        toggleBtn: makeElement(),
        railOpts: {gridCols: 3},
        THREE: { MathUtils: { clamp: (v, lo, hi) => Math.max(lo, Math.min(v, hi)) } },
    });
    vm.runInContext(controls, context);
    const refresh = () => vm.runInContext('syncLayoutNavigationButtons()', context);
    return { rail, previous, next, context, refresh };
}

test('portrait rail enables Previous when card 2 is targeted, before card damping crosses 0.5', () => {
    const nav = makeNavigation();
    nav.refresh();
    assert.equal(nav.previous.disabled, true);
    nav.rail.targetIndex = 1;
    nav.rail.index = 0.12;
    nav.refresh();
    assert.equal(nav.previous.disabled, false, 'previous card 1 is available as soon as target is card 2');
    assert.equal(nav.next.disabled, false);
    nav.rail.index = 0.98;
    nav.refresh();
    assert.equal(nav.previous.disabled, false);
});

test('rapid first-second-first changes apply the last target without a stale gray button', () => {
    const nav = makeNavigation();
    [1, 0, 1, 2, 1, 0].forEach((index) => {
        nav.rail.targetIndex = index;
        nav.refresh();
        assert.equal(nav.previous.disabled, index === 0);
        assert.equal(nav.next.disabled, false);
    });
    nav.rail.targetIndex = 4;
    nav.refresh();
    assert.equal(nav.previous.disabled, false);
    assert.equal(nav.next.disabled, true);
});

test('grid availability keeps row-oriented focus semantics', () => {
    const nav = makeNavigation();
    nav.context.layout = 'grid';
    nav.rail.index = 3;
    nav.rail.targetIndex = 0;
    nav.refresh();
    assert.equal(nav.previous.disabled, false);
    assert.equal(nav.next.disabled, true);
});

test('rail destination changes notify chrome exactly once, independent of card interpolation', () => {
    assert.match(card, /const previousTarget = this\.targetIndex;\s*this\.targetIndex = newTarget;/);
    assert.match(card, /newTarget !== previousTarget && this\.onNavigationTargetChange\?\.\(newTarget\);/);
    assert.match(main, /rail\.onNavigationTargetChange = syncLayoutNavigationButtons;/);
    const nav = makeNavigation();
    nav.rail.onNavigationTargetChange = nav.refresh;
    nav.rail.targetIndex = 1;
    nav.rail.onNavigationTargetChange(1);
    assert.equal(nav.previous.disabled, false);
});
