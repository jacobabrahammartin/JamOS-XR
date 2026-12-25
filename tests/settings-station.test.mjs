import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { HandheldProjectRailGesture } from "../site/src/input/HandheldProjectRailGesture.js";

const read = file => readFileSync(new URL(file, import.meta.url), "utf8");
const main = read("../site/src/main.js");
const css = read("../site/assets/web/settings-station.css");
const index = read("../site/index.html");
const lifecycle = main.slice(main.indexOf("    /* #region DOM settings presentation lifecycle */"),
    main.indexOf("    /* #endregion DOM settings presentation lifecycle */"));

class Element {
    constructor() {
        this.children = []; this.dataset = {}; this.attributes = new Map();
        this.classes = new Set(); this.classList = {
            add: name => this.classes.add(name),
            remove: name => this.classes.delete(name),
            contains: name => this.classes.has(name),
        };
    }
    appendChild(el) { this.children.push(el); el.parent = this; return el; }
    get isConnected() { return this.root === "document" || this.parent?.isConnected === true; }
    remove() { this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
    setAttribute(name, value) { this.attributes.set(name, value); }
    querySelector(selector) {
        return this.children.find(child => "." + child.className === selector)
            ?? this.children.map(child => child.querySelector(selector)).find(Boolean) ?? null;
    }
    getBoundingClientRect() { return { width: 400, height: 720 }; }
    focus() {}
}

function host() {
    const body = new Element(); body.root = "document";
    const frames = []; const timers = new Map(); const events = []; const listeners = new Map();
    const musicEvents = [];
    let timerId = 0;
    const env = {
        document: { body, createElement: () => new Element() },
        window: {
            addEventListener: (name, callback) => listeners.set(name, callback),
            removeEventListener: (name, callback) => {
                listeners.get(name) === callback && listeners.delete(name);
            },
            setTimeout: callback => { timers.set(++timerId, callback); return timerId; },
            clearTimeout: id => timers.delete(id),
            dispatchEvent: event => events.push(event.detail),
        },
        requestAnimationFrame: callback => frames.push(callback),
        CustomEvent: class { constructor(name, options) { this.type = name; this.detail = options.detail; } },
        isDomUiAllowed: () => true,
        music: { onModalOpen: () => musicEvents.push("open"), onModalClose: () => musicEvents.push("close") },
    };
    vm.createContext(env);
    vm.runInContext(`let __settingsPanelRoot = null;
        class SettingsUI {
            overlay = null; escHandler = null; closeTimer = null;
            xrNativeTrailStateHandler = null; xrNativeRippleStateHandler = null;
            buildOSContent() {} buildAccessibilityContent() {}
            ${lifecycle}
        }
        globalThis.ui = new SettingsUI();
        globalThis.openNow = () => __settingsPanelRoot?.isConnected === true;`, env);
    return { ...env, body, events, timers, listeners, musicEvents,
        frame: () => frames.splice(0).forEach(callback => callback()),
        flush: () => [...timers.values()].forEach(callback => callback()) };
}

test("settings presenter is fixed above the scene, fits viewport and has independently scrollable body", () => {
    assert.match(index, /assets\/web\/settings-station\.css\?v=portrait-7\.1/);
    assert.match(css, /\.settings-overlay\s*\{[^}]*position:\s*fixed;[^}]*inset:\s*0;[^}]*z-index:\s*10110;/s);
    assert.match(css, /\.settings-panel\s*\{[^}]*max-block-size:\s*100%;[^}]*min-block-size:\s*0;/s);
    assert.match(css, /\.settings-body\s*\{[^}]*overflow-y:\s*auto;[^}]*touch-action:\s*pan-y;/s);
    assert.match(css, /\.settings-overlay\.active\s*\{\s*opacity:\s*1;/);
    assert.match(css, /\.settings-panel \.setting-actions > \*\s*\{\s*flex:\s*0 0 auto;\s*min-block-size:\s*44px;/);
    assert.match(css, /\.settings-panel \.jam-switch:checked/);
    assert.match(css, /prefers-reduced-motion: reduce/);
});

test("independent layout navigation controls persist, stay horizontal and support isolated gestures", () => {
    assert.match(main, /Layout Switch Button/);
    assert.match(main, /Directional Navigation Buttons/);
    assert.match(main, /Directional Gesture Navigation/);
    assert.match(main, /let showLayoutSwitchButton = true/);
    assert.match(main, /let showDirectionalNavigationButtons = true/);
    assert.match(main, /let enableDirectionalGestureNavigation = true/);
    assert.match(main, /id\s*=\s*["']layout-nav-cluster["']/);
    assert.match(main, /layoutNavCluster\.dataset\.axis = "horizontal"/);
    assert.match(main, /previousIcon[\s\S]*style\.transform[\s\S]*rotate\(/);
    assert.match(main, /nextIcon[\s\S]*style\.transform[\s\S]*rotate\(/);
    assert.match(main, /layout-nav-previous-slot/);
    assert.match(main, /layout-nav-next-slot/);
    assert.match(main, /beginLayoutNavigationGesture/);
    assert.match(main, /LAYOUT_NAVIGATION_GESTURE_THRESHOLD_PX/);
    assert.match(main, /navigateGrid\(direction, 0\)/);
    assert.match(main, /rail\.setIndex\(nextIndex\)/);
});

test("both settings dialogs mount with original semantic type, ownership and a single open event", () => {
    ["os", "accessibility"].forEach(type => {
        const h = host(); h.ui.open(type);
        assert.equal(h.openNow(), true);
        assert.equal(h.body.children.length, 1);
        assert.equal(h.ui.overlay.dataset.jamosSettingsState, "opening");
        assert.equal(h.ui.overlay.querySelector(".settings-panel").attributes.get("role"), "dialog");
        assert.equal(h.events.length, 1);
        assert.equal(h.events[0].type, type);
        h.frame();
        assert.equal(h.ui.overlay.dataset.jamosSettingsState, "open");
        assert.equal(h.ui.overlay.classList.contains("active"), true);
    });
});

test("closing owns input until removal, repeated close and stale entry frame cannot revive a panel", () => {
    const h = host(); h.ui.open("os"); const old = h.ui.overlay;
    h.ui.close(); h.ui.close(); h.frame();
    assert.equal(h.openNow(), true);
    assert.equal(old.dataset.jamosSettingsState, "closing");
    assert.equal(old.classList.contains("active"), false);
    assert.equal(h.timers.size, 1);
    h.flush();
    assert.equal(h.openNow(), false);
    assert.equal(h.body.children.length, 0);
    assert.deepEqual(h.events.map(event => event.open), [true, false]);
    assert.deepEqual(h.musicEvents, ["open", "close"]);
});

test("rapid replace cancels old retirement while preserving new panel and balanced lifecycle", () => {
    const h = host(); h.ui.open("os"); const old = h.ui.overlay;
    h.ui.close(); const staleClose = [...h.timers.values()][0];
    h.ui.open("accessibility"); const next = h.ui.overlay;
    h.frame(); staleClose();
    assert.equal(old.isConnected, false);
    assert.equal(next.isConnected, true);
    assert.equal(h.body.children.length, 1);
    assert.equal(h.openNow(), true);
    assert.equal(next.classList.contains("active"), true);
    h.ui.close(); h.flush();
    assert.deepEqual(h.events.map(event => event.open), [true, false, true, false]);
    assert.deepEqual(h.musicEvents, ["open", "close", "open", "close"]);
});

test("Escape is consumed by the active or closing settings panel and does not restart retirement", () => {
    const h = host(); h.ui.open("os"); h.frame();
    let prevented = 0, stopped = 0;
    const e = {key: "Escape", preventDefault: () => prevented++, stopImmediatePropagation: () => stopped++};
    h.listeners.get("keydown")(e); h.listeners.get("keydown")(e);
    assert.equal(prevented, 2); assert.equal(stopped, 2);
    assert.equal(h.timers.size, 1); h.flush();
    assert.equal(h.listeners.has("keydown"), false);
});

const event = (x,y,timeStamp=0,pointerId=1) => ({clientX:x,clientY:y,timeStamp,pointerId});
test("all three Setting Station cards tolerate tap jitter and reject changed card, pointer, axis or route", () => {
    ["portrait", "landscape"].forEach(orientation => {
        ["rail", "grid"].forEach(layout => {
            [0,1,2].forEach(cardIndex => {
                const hit = { kind: "card", cardIndex };
                const epoch = `settings|${layout}|1|${orientation}`;
                const axis = layout === "grid" ? "portrait" : orientation;
                const tap = new HandheldProjectRailGesture(event(100,100),axis,hit,epoch);
                tap.move(event(101,99,16)); tap.move(event(102,102,32));
                assert(tap.matchesTap(hit,epoch));
                assert(!tap.matchesTap({...hit,cardIndex: (cardIndex+1)%3},epoch));
                assert(!tap.matchesTap(hit,epoch+"retired"));
                const swipe = new HandheldProjectRailGesture(event(100,100),axis,hit,epoch);
                assert.equal(swipe.move(event(240,250,16,2)).kind,"ignore");
                assert.equal(swipe.move(axis === "portrait" ? event(100,170,32) : event(30,100,32)).kind,"claim");
                swipe.move(event(100,100,48));
                assert(!swipe.matchesTap(hit,epoch));
            });
        });
    });
    assert.match(main, /function ownsHandheldSemanticGesture\(\) \{\s*return isHandheldProjectRail\(\) \|\| isHandheldSettingsGesture\(\)/);
    assert.match(main, /case "grid": applyHandheldSettingsGridStep\(session, e\);/);
    assert.match(main, /session\.matchesTap\(hit, projectRailGestureEpoch\(\)\) && activateBrowserCardRailSemanticHit\(hit\)/);
    assert.match(main, /_path !== "settings" && __isSettingsPanelOpenNow\(\) && settingsUI\.close\("replace"\)/);
});
