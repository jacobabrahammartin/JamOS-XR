import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

class Element extends EventTarget {
    constructor() { super(); this.open = false; this.children = new Map(); }
    setAttribute() {}
    querySelector(selector) {
        if (!this.children.has(selector)) this.children.set(selector, new Element());
        return this.children.get(selector);
    }
    showModal() { this.open = true; }
    close() { this.open = false; }
    remove() {}
    focus() {}
}
const windowStub = new EventTarget();
windowStub.matchMedia = () => ({matches: false});
windowStub.navigator = {userAgent: "Chrome", platform: "Linux"};
globalThis.window = windowStub;
Object.defineProperty(globalThis, "navigator", {value: windowStub.navigator, configurable: true});
let dialog;
globalThis.document = {
    readyState: "loading",
    createElement() { dialog = new Element(); return dialog; },
    body: {append() {}},
};
const { resolveJamOSLaunch, mountJamOSInstallChoice } = await import("../site/src/web/pwa/JamOSPwaLaunch.js");
const event = type => new Event(type, {cancelable: true});
const flush = () => new Promise(resolve => setImmediate(resolve));

test("launch context follows standalone display mode, not a shared URL", () => {
    const environment = (matches, standalone) => ({matchMedia: () => ({matches}), navigator: {standalone}});
    assert.equal(resolveJamOSLaunch(environment(false, false)), "browser");
    assert.equal(resolveJamOSLaunch(environment(true, false)), "installed");
    assert.equal(resolveJamOSLaunch(environment(false, true)), "installed");
});
test("BIOS waits for choice and continues exactly once", () => {
    let continued = 0;
    const choice = mountJamOSInstallChoice({enabled: true, canOpen: () => true, onContinue: () => continued++});
    assert.equal(choice.intercept(event("pointerdown")), true);
    assert.equal(dialog.open, false);
    assert.equal(choice.intercept(event("click")), true);
    assert.equal(dialog.open, true);
    assert.equal(continued, 0);
    dialog.querySelector("[data-pwa-continue]").dispatchEvent(event("click"));
    assert.equal(continued, 1);
    assert.equal(dialog.open, false);
    assert.equal(choice.intercept(event("click")), false);
    choice.dispose();
});
test("native prompt runs only on explicit install click; dismissal preserves continue", async () => {
    let calls = 0;
    const prompt = event("beforeinstallprompt");
    prompt.prompt = async () => { calls++; };
    prompt.userChoice = Promise.resolve({outcome: "dismissed"});
    window.dispatchEvent(prompt);
    assert.equal(prompt.defaultPrevented, true);
    let continued = 0;
    const choice = mountJamOSInstallChoice({enabled: true, canOpen: () => true, onContinue: () => continued++});
    choice.intercept(event("click"));
    assert.equal(calls, 0);
    dialog.querySelector("[data-pwa-install]").dispatchEvent(event("click"));
    assert.equal(calls, 1);
    await flush();
    assert.equal(dialog.querySelector("[data-pwa-install]").disabled, false);
    assert.match(dialog.querySelector("[data-pwa-status]").textContent, /dismissed/);
    dialog.querySelector("[data-pwa-continue]").dispatchEvent(event("click"));
    assert.equal(continued, 1);
    choice.dispose();
});
test("manual install instructions never claim installation", () => {
    const choice = mountJamOSInstallChoice({enabled: true, canOpen: () => true, onContinue: () => {}});
    choice.intercept(event("click"));
    dialog.querySelector("[data-pwa-install]").dispatchEvent(event("click"));
    assert.match(dialog.querySelector("[data-pwa-status]").textContent, /browser menu/);
    choice.dispose();
});
test("manifest scopes GitHub Pages launch and icons to the project", () => {
    const manifest = JSON.parse(fs.readFileSync(new URL("../site/manifest.webmanifest", import.meta.url), "utf8"));
    const base = new URL("https://example.github.io/JamOS-XR/manifest.webmanifest");
    assert.equal(new URL(manifest.start_url, base).pathname, "/JamOS-XR/");
    assert.equal(new URL(manifest.scope, base).pathname, "/JamOS-XR/");
    assert.equal(manifest.display, "standalone");
    assert.deepEqual(manifest.icons.map(icon => icon.sizes), ["192x192", "512x512"]);
    manifest.icons.forEach(icon => assert(fs.existsSync(new URL("../site/" + icon.src, import.meta.url))));
});

test("installation acceptance waits for confirmation and does not advance browser boot", async () => {
    const prompt = event("beforeinstallprompt");
    prompt.prompt = async () => {};
    prompt.userChoice = Promise.resolve({outcome: "accepted"});
    window.dispatchEvent(prompt);
    let continued = 0;
    const choice = mountJamOSInstallChoice({enabled: true, canOpen: () => true, onContinue: () => continued++});
    choice.intercept(event("click"));
    dialog.querySelector("[data-pwa-install]").dispatchEvent(event("click"));
    await flush();
    assert.match(dialog.querySelector("[data-pwa-status]").textContent, /accepted/);
    window.dispatchEvent(event("appinstalled"));
    assert.match(dialog.querySelector("[data-pwa-status]").textContent, /confirmed/);
    assert.equal(continued, 0);
    dialog.querySelector("[data-pwa-continue]").dispatchEvent(event("click"));
    assert.equal(continued, 1);
    choice.dispose();
});
test("unsupported or excluded surfaces preserve normal BIOS input", () => {
    const choice = mountJamOSInstallChoice({enabled: false, canOpen: () => true, onContinue: () => {}});
    assert.equal(choice.intercept(event("pointerdown")), false);
    assert.equal(choice.intercept(event("click")), false);
    choice.dispose();
});
