import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import vm from "node:vm";
import { preparePreview } from "../tools/pwa-preview/prepare.mjs";

class MemoryStorage {
    #data = new Map();
    get length() { return this.#data.size; }
    key(index) { return [...this.#data.keys()][index] ?? null; }
    getItem(key) { return this.#data.get(String(key)) ?? null; }
    setItem(key, value) { this.#data.set(String(key), String(value)); }
    removeItem(key) { this.#data.delete(String(key)); }
    clear() { this.#data.clear(); }
}

test("preview reads, writes, enumeration and clear never modify existing storage keys", async () => {
    const local = new MemoryStorage();
    const session = new MemoryStorage();
    local.setItem("jam.username", "Production");
    session.setItem("jamxr.session.active", "1");
    const window = { localStorage: local, sessionStorage: session };
    vm.runInNewContext(await readFile(new URL("../tools/pwa-preview/preview-storage.js", import.meta.url), "utf8"), { window });
    assert.equal(window.__JAMOS_PREVIEW_STORAGE_READY__, true);
    assert.equal(window.localStorage.getItem("jam.username"), null);
    window.localStorage.setItem("jam.username", "Preview");
    window.localStorage.example = "test";
    assert.equal(window.localStorage.example, "test");
    assert.equal(window.localStorage.length, 2);
    assert.equal(window.localStorage.key(0), "jam.username");
    assert.equal(local.getItem("jam.username"), "Production");
    assert.equal(local.getItem("jamos-pwa-preview:jam.username"), "Preview");
    window.sessionStorage.setItem("jamxr.session.active", "preview");
    window.localStorage.clear();
    window.sessionStorage.clear();
    assert.equal(window.localStorage.length, 0);
    assert.equal(window.sessionStorage.length, 0);
    assert.equal(local.getItem("jam.username"), "Production");
    assert.equal(session.getItem("jamxr.session.active"), "1");
    assert.equal(local.length, 1);
    assert.equal(session.length, 1);
});

test("preview preparation assigns a distinct installed app identity without changing project scope", async () => {
    const root = await mkdtemp(join(tmpdir(), "jamos-preview-"));
    try {
        await mkdir(join(root, "src/web/pwa"), { recursive: true });
        await writeFile(join(root, "manifest.webmanifest"), JSON.stringify({
            name: "JamOS XR", id: "./", scope: "./", start_url: "./?launch=app", display: "fullscreen"
        }));
        await writeFile(join(root, "index.html"), '<html><head><title>jamOS • Three.js Edition</title></head><body><script type="module" src="./src/main.js?v=search-activator-entry-1"></script></body></html>');
        await writeFile(join(root, "src/web/pwa/JamOSPwaLaunch.js"), 'const title = "JamOS XR";');
        const commit = "a".repeat(40);
        const totals = await preparePreview({ site: root, commit });
        const manifest = JSON.parse(await readFile(join(root, "manifest.webmanifest"), "utf8"));
        const index = await readFile(join(root, "index.html"), "utf8");
        const info = JSON.parse(await readFile(join(root, "preview-info.json"), "utf8"));
        assert.equal(manifest.name, "JamOS XR Preview");
        assert.equal(manifest.id, "./");
        assert.equal(new URL(manifest.start_url, "https://example.github.io/JamOS-XR-PWA-Preview/manifest.webmanifest").pathname, "/JamOS-XR-PWA-Preview/");
        assert(index.indexOf("./preview-storage.js") < index.indexOf("./src/main.js"));
        assert(index.includes("__JAMOS_PREVIEW_STORAGE_READY__"));
        assert(index.includes("noindex, nofollow"));
        assert.equal(info.sourceCommit, commit);
        assert.equal(totals.files, 5);
    } finally {
        await rm(root, { recursive: true, force: true });
    }
});
